import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { attachSupabaseAuth } from "@/integrations/supabase/attach-auth-middleware";
import {
  buildScheduleRowsForDate,
  computeDailyAdaptation,
  computeDailyCompliance,
  type PlanData,
  type ScheduleMeal,
} from "./adaptive.server";
import {
  aggregateWeek,
  decideWeeklyAdaptation,
  getWeekStart,
  isoDaysBefore,
  type DailySummaryRow,
} from "./adaptive.weekly.server";

type Ctx = { supabase: ReturnType<typeof getSupabaseStub>; userId: string };
function getSupabaseStub() {
  // Type helper only — actual client comes from middleware context
  return null as unknown as import("@supabase/supabase-js").SupabaseClient<
    import("@/integrations/supabase/types").Database
  >;
}

async function resolveClientId(supabase: Ctx["supabase"], userId: string, requestedClientId?: string) {
  if (requestedClientId) {
    // Verify user has access (either is the client or is staff)
    const { data: client } = await supabase
      .from("clients")
      .select("id, user_id")
      .eq("id", requestedClientId)
      .maybeSingle();
    if (!client) throw new Error("Danışan bulunamadı");
    if (client.user_id !== userId) {
      // Check staff role
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      const isStaff = roles?.some((r) => r.role === "dietitian" || r.role === "super_admin");
      if (!isStaff) throw new Error("Yetkiniz yok");
    }
    return requestedClientId;
  }
  // Default: lookup client by user
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!client) throw new Error("Danışan kaydınız bulunamadı");
  return client.id;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// ============================================
// 1. Materialize today's schedule from active plan
// ============================================
export const materializeDailySchedule = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; date?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);
    const dateIso = data.date ?? todayIso();
    const targetDate = new Date(dateIso + "T00:00:00Z");

    // Find active plan
    const { data: plan } = await supabase
      .from("diet_plans")
      .select("id, plan_data, status, daily_calorie_target")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!plan) {
      return { materialized: 0, reason: "Aktif plan yok" };
    }
    if (plan.status === "paused") {
      return { materialized: 0, reason: "Plan duraklatılmış" };
    }
    if (plan.status === "archived") {
      return { materialized: 0, reason: "Plan arşivlenmiş" };
    }

    // Check if already materialized
    const { data: existing } = await supabase
      .from("daily_meal_schedule")
      .select("id")
      .eq("client_id", clientId)
      .eq("schedule_date", dateIso)
      .limit(1);

    if (existing && existing.length > 0) {
      return { materialized: 0, reason: "Bugün için plan zaten oluşturulmuş", existing: true };
    }

    const rows = buildScheduleRowsForDate({
      clientId,
      planId: plan.id,
      plan: (plan.plan_data as PlanData | null) ?? null,
      date: targetDate,
    });

    if (rows.length === 0) {
      return { materialized: 0, reason: "Plan içeriği bu gün için boş" };
    }

    const { error } = await supabase.from("daily_meal_schedule").insert(rows);
    if (error) throw new Error(`Materialize hatası: ${error.message}`);

    return { materialized: rows.length, planId: plan.id, dailyTarget: plan.daily_calorie_target };
  });

// ============================================
// 2. Log a meal action (followed | deviated | skipped | unknown)
// ============================================
export const logMealAction = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator(
    (input: {
      scheduleId: string;
      action: "followed" | "deviated" | "skipped" | "unknown";
      foodLogId?: string;
      actualKcal?: number;
      actualProteinG?: number;
      actualCarbsG?: number;
      actualFatG?: number;
      notes?: string;
    }) => input
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;

    // Load schedule row
    const { data: sched, error: schedErr } = await supabase
      .from("daily_meal_schedule")
      .select("id, client_id, plan_id, planned_kcal, planned_protein_g, planned_carbs_g, planned_fat_g, status")
      .eq("id", data.scheduleId)
      .maybeSingle();
    if (schedErr || !sched) throw new Error("Öğün kaydı bulunamadı");

    // Verify access
    await resolveClientId(supabase, userId, sched.client_id);

    const statusMap = {
      followed: "completed",
      deviated: "deviated",
      skipped: "skipped",
      unknown: "unknown",
    } as const;
    const newStatus = statusMap[data.action];

    const actualKcal =
      data.action === "skipped"
        ? 0
        : data.action === "followed"
        ? data.actualKcal ?? sched.planned_kcal ?? 0
        : data.actualKcal ?? 0;
    const actualP =
      data.action === "skipped"
        ? 0
        : data.action === "followed"
        ? data.actualProteinG ?? sched.planned_protein_g ?? null
        : data.actualProteinG ?? null;
    const actualC =
      data.action === "skipped"
        ? 0
        : data.action === "followed"
        ? data.actualCarbsG ?? sched.planned_carbs_g ?? null
        : data.actualCarbsG ?? null;
    const actualF =
      data.action === "skipped"
        ? 0
        : data.action === "followed"
        ? data.actualFatG ?? sched.planned_fat_g ?? null
        : data.actualFatG ?? null;

    const { error: updErr } = await supabase
      .from("daily_meal_schedule")
      .update({
        status: newStatus,
        actual_kcal: actualKcal,
        actual_protein_g: actualP,
        actual_carbs_g: actualC,
        actual_fat_g: actualF,
        food_log_id: data.foodLogId ?? null,
      })
      .eq("id", data.scheduleId);
    if (updErr) throw new Error(`Güncelleme hatası: ${updErr.message}`);

    const deviationKcal = (Number(actualKcal) || 0) - (Number(sched.planned_kcal) || 0);
    await supabase.from("meal_compliance_events").insert({
      client_id: sched.client_id,
      schedule_id: sched.id,
      event_type: data.action,
      deviation_kcal: deviationKcal,
      notes: data.notes ?? null,
    });

    return { ok: true, scheduleId: sched.id, planId: sched.plan_id, clientId: sched.client_id };
  });

// ============================================
// 3. Adapt remaining meals for today
// ============================================
export const adaptRemainingMeals = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; date?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);
    const dateIso = data.date ?? todayIso();

    // Get plan target
    const { data: plan } = await supabase
      .from("diet_plans")
      .select("id, daily_calorie_target, adaptive_enabled, status")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!plan) return { skipped: true, reason: "Aktif plan yok", adapted: [] };
    if (!plan.adaptive_enabled) return { skipped: true, reason: "Adaptasyon kapalı", adapted: [] };
    if (plan.status !== "active") return { skipped: true, reason: "Plan aktif değil", adapted: [] };

    const { data: meals } = await supabase
      .from("daily_meal_schedule")
      .select(
        "id, meal_index, status, planned_kcal, planned_protein_g, planned_carbs_g, planned_fat_g, actual_kcal, actual_protein_g, actual_carbs_g, actual_fat_g, adapted, adapted_from_kcal"
      )
      .eq("client_id", clientId)
      .eq("schedule_date", dateIso)
      .order("meal_index", { ascending: true });

    const result = computeDailyAdaptation({
      meals: (meals ?? []) as ScheduleMeal[],
      dailyTargetKcal: plan.daily_calorie_target ?? 0,
    });

    if (result.skipped || result.adapted.length === 0) {
      return { skipped: true, reason: result.reason, warnings: result.warnings, adapted: [] };
    }

    // Apply adaptations
    for (const a of result.adapted) {
      await supabase
        .from("daily_meal_schedule")
        .update({
          planned_kcal: a.new_kcal,
          planned_protein_g: a.new_protein_g,
          planned_carbs_g: a.new_carbs_g,
          planned_fat_g: a.new_fat_g,
          adapted: true,
          adapted_from_kcal: a.from_kcal,
          adaptation_reason: a.reason,
        })
        .eq("id", a.id);

      await supabase.from("meal_compliance_events").insert({
        client_id: clientId,
        schedule_id: a.id,
        event_type: "adapted",
        deviation_kcal: a.new_kcal - a.from_kcal,
        notes: a.reason,
      });
    }

    return { skipped: false, adapted: result.adapted, warnings: result.warnings };
  });

// ============================================
// 4. Compute daily compliance summary
// ============================================
export const computeDailyComplianceFn = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; date?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);
    const dateIso = data.date ?? todayIso();

    const { data: meals } = await supabase
      .from("daily_meal_schedule")
      .select(
        "id, meal_index, status, planned_kcal, planned_protein_g, planned_carbs_g, planned_fat_g, actual_kcal, actual_protein_g, actual_carbs_g, actual_fat_g, adapted, adapted_from_kcal, plan_id"
      )
      .eq("client_id", clientId)
      .eq("schedule_date", dateIso)
      .order("meal_index", { ascending: true });

    if (!meals || meals.length === 0) {
      return { skipped: true, reason: "Bu gün için öğün yok" };
    }

    const summary = computeDailyCompliance(meals as ScheduleMeal[]);

    // Compute silent_days_streak: count consecutive silent days backwards from yesterday
    let silentStreak = summary.engagement_status === "silent" ? 1 : 0;
    if (summary.engagement_status !== "silent") {
      silentStreak = 0;
    } else {
      // Look back up to 30 days
      const { data: prior } = await supabase
        .from("daily_compliance_summary")
        .select("summary_date, engagement_status")
        .eq("client_id", clientId)
        .lt("summary_date", dateIso)
        .order("summary_date", { ascending: false })
        .limit(30);
      for (const r of prior ?? []) {
        if (r.engagement_status === "silent") silentStreak++;
        else break;
      }
    }

    // Compute streak_day_number (consecutive engaged days)
    let streakDay = summary.engagement_status === "engaged" ? 1 : 0;
    if (summary.engagement_status === "engaged") {
      const { data: prior } = await supabase
        .from("daily_compliance_summary")
        .select("summary_date, engagement_status")
        .eq("client_id", clientId)
        .lt("summary_date", dateIso)
        .order("summary_date", { ascending: false })
        .limit(30);
      for (const r of prior ?? []) {
        if (r.engagement_status === "engaged") streakDay++;
        else break;
      }
    }

    const planId = (meals[0] as { plan_id?: string | null }).plan_id ?? null;

    const { error } = await supabase.from("daily_compliance_summary").upsert(
      {
        client_id: clientId,
        plan_id: planId,
        summary_date: dateIso,
        total_planned_kcal: summary.total_planned_kcal,
        total_actual_kcal: summary.total_actual_kcal,
        deviation_kcal: summary.deviation_kcal,
        compliance_pct: summary.compliance_pct,
        meals_total: summary.meals_total,
        meals_followed: summary.meals_followed,
        meals_deviated: summary.meals_deviated,
        meals_skipped: summary.meals_skipped,
        meals_logged: summary.meals_logged,
        engagement_status: summary.engagement_status,
        silent_days_streak: silentStreak,
        streak_day_number: streakDay,
      },
      { onConflict: "client_id,summary_date" }
    );
    if (error) throw new Error(`Özet kaydı hatası: ${error.message}`);

    return { ok: true, summary, silentStreak, streakDay };
  });

// ============================================
// 5. Fetch today's schedule for UI
// ============================================
export const getTodaySchedule = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; date?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);
    const dateIso = data.date ?? todayIso();

    const { data: plan } = await supabase
      .from("diet_plans")
      .select("id, title, daily_calorie_target, protein_g, carbs_g, fat_g, status, adaptive_enabled, weekly_adaptive_enabled")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: meals } = await supabase
      .from("daily_meal_schedule")
      .select("*")
      .eq("client_id", clientId)
      .eq("schedule_date", dateIso)
      .order("meal_index", { ascending: true });

    const { data: summary } = await supabase
      .from("daily_compliance_summary")
      .select("*")
      .eq("client_id", clientId)
      .eq("summary_date", dateIso)
      .maybeSingle();

    return { clientId, date: dateIso, plan, meals: meals ?? [], summary };
  });

// ============================================
// 6. Compute weekly compliance (last 7 days ending yesterday)
// ============================================
export const computeWeeklyComplianceFn = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; weekStart?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);

    const today = new Date();
    const thisWeekStart = getWeekStart(today);
    const weekStart = data.weekStart ?? isoDaysBefore(thisWeekStart, 7);
    const weekEnd = isoDaysBefore(weekStart, -6);

    const { data: rows } = await supabase
      .from("daily_compliance_summary")
      .select(
        "summary_date, engagement_status, compliance_pct, total_planned_kcal, total_actual_kcal, deviation_kcal, plan_id"
      )
      .eq("client_id", clientId)
      .gte("summary_date", weekStart)
      .lte("summary_date", weekEnd)
      .order("summary_date", { ascending: true });

    const agg = aggregateWeek({
      weekStart,
      rows: (rows ?? []) as DailySummaryRow[],
    });

    const planId =
      (rows?.find((r) => (r as { plan_id?: string | null }).plan_id) as
        | { plan_id?: string | null }
        | undefined)?.plan_id ?? null;

    const { error } = await supabase.from("weekly_compliance_summary").upsert(
      {
        client_id: clientId,
        plan_id: planId,
        week_start: weekStart,
        engaged_days: agg.engaged_days,
        partial_days: agg.partial_days,
        silent_days: agg.silent_days,
        total_planned_kcal: agg.total_planned_kcal,
        total_actual_kcal: agg.total_actual_kcal,
        weekly_deviation_kcal: agg.weekly_deviation_kcal,
        compliance_pct: agg.compliance_pct,
      },
      { onConflict: "client_id,week_start" }
    );
    if (error) throw new Error(`Haftalık özet kaydı: ${error.message}`);

    return { ok: true, weekStart, weekEnd, agg };
  });

// ============================================
// 7. Adapt next week based on weekly compliance
// ============================================
export const adaptNextWeekFn = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId?: string; weekStart?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);

    const today = new Date();
    const thisWeekStart = getWeekStart(today);
    const weekStart = data.weekStart ?? isoDaysBefore(thisWeekStart, 7);

    const { data: weekly } = await supabase
      .from("weekly_compliance_summary")
      .select("*")
      .eq("client_id", clientId)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (!weekly) {
      return { skipped: true, reason: "Haftalık özet henüz hesaplanmamış" };
    }

    const { data: plan } = await supabase
      .from("diet_plans")
      .select("id, daily_calorie_target, weekly_adaptive_enabled, status")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!plan) return { skipped: true, reason: "Aktif plan yok" };

    const planned = Number(weekly.total_planned_kcal) || 0;
    const deviation = Number(weekly.weekly_deviation_kcal) || 0;
    const avgDevPct = planned > 0 ? Math.round((deviation / planned) * 1000) / 10 : null;

    const decision = decideWeeklyAdaptation({
      agg: {
        week_start: weekStart,
        engaged_days: weekly.engaged_days,
        partial_days: weekly.partial_days,
        silent_days: weekly.silent_days,
        total_planned_kcal: planned,
        total_actual_kcal: Number(weekly.total_actual_kcal) || 0,
        weekly_deviation_kcal: deviation,
        compliance_pct: weekly.compliance_pct,
        avg_daily_deviation_pct: avgDevPct,
      },
      currentDailyTarget: plan.daily_calorie_target ?? null,
      weeklyAdaptiveEnabled: plan.weekly_adaptive_enabled,
    });

    if (decision.action === "pause") {
      await supabase.from("diet_plans").update({ status: "paused" }).eq("id", plan.id);
      await supabase
        .from("weekly_compliance_summary")
        .update({
          adapted_for_next_week: false,
          adaptation_notes: decision.reason + " | " + decision.notes,
        })
        .eq("id", weekly.id);
      return { action: "pause", planId: plan.id, reason: decision.reason };
    }

    if (decision.action === "skip") {
      await supabase
        .from("weekly_compliance_summary")
        .update({
          adapted_for_next_week: false,
          adaptation_notes: decision.reason + " | " + decision.notes,
        })
        .eq("id", weekly.id);
      return { action: "skip", reason: decision.reason };
    }

    if (decision.new_daily_target && decision.new_daily_target > 0) {
      await supabase
        .from("diet_plans")
        .update({ daily_calorie_target: decision.new_daily_target })
        .eq("id", plan.id);
    }

    await supabase
      .from("weekly_compliance_summary")
      .update({
        adapted_for_next_week: true,
        adaptation_notes: decision.reason + " | " + decision.notes,
      })
      .eq("id", weekly.id);

    return {
      action: "adapt",
      planId: plan.id,
      from: decision.from_daily_target,
      to: decision.new_daily_target,
      scale: decision.scale,
      reason: decision.reason,
    };
  });

// ============================================
// 8. Set plan status (pause / resume / archive) — staff only
// ============================================
export const setPlanStatus = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator(
    (input: { planId: string; status: "active" | "paused" | "archived"; reason?: string }) => input
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;

    // Verify staff role
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isStaff = roles?.some((r) => r.role === "dietitian" || r.role === "super_admin");
    if (!isStaff) throw new Error("Bu işlem için diyetisyen yetkisi gerekli");

    const { data: plan, error: loadErr } = await supabase
      .from("diet_plans")
      .select("id, client_id, status, is_active")
      .eq("id", data.planId)
      .maybeSingle();
    if (loadErr || !plan) throw new Error("Plan bulunamadı");

    const { error } = await supabase
      .from("diet_plans")
      .update({
        status: data.status,
        is_active: data.status === "active",
      })
      .eq("id", data.planId);
    if (error) throw new Error(`Plan güncellenemedi: ${error.message}`);

    return { ok: true, planId: plan.id, from: plan.status, to: data.status };
  });

// ============================================
// 9. Get 30-day engagement series for heatmap
// ============================================
export const getEngagementSeries = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { clientId: string; days?: number }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const clientId = await resolveClientId(supabase, userId, data.clientId);
    const days = Math.min(Math.max(data.days ?? 30, 7), 90);

    const today = new Date();
    const from = new Date(today);
    from.setUTCDate(from.getUTCDate() - (days - 1));
    const fromIso = from.toISOString().slice(0, 10);
    const toIso = today.toISOString().slice(0, 10);

    const { data: rows } = await supabase
      .from("daily_compliance_summary")
      .select("summary_date, engagement_status, compliance_pct, deviation_kcal, meals_logged, meals_total")
      .eq("client_id", clientId)
      .gte("summary_date", fromIso)
      .lte("summary_date", toIso)
      .order("summary_date", { ascending: true });

    // Build full date series with gaps as "no_data"
    type Row = {
      summary_date: string;
      engagement_status: string;
      compliance_pct: number | null;
      deviation_kcal: number | null;
      meals_logged: number;
      meals_total: number;
    };
    const map = new Map<string, Row>();
    (rows ?? []).forEach((r) => map.set(r.summary_date, r as Row));

    const series: Array<{
      date: string;
      status: "engaged" | "partial" | "silent" | "no_data";
      compliance_pct: number | null;
      deviation_kcal: number | null;
      meals_logged: number;
      meals_total: number;
    }> = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(from);
      d.setUTCDate(d.getUTCDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const r = map.get(iso);
      series.push({
        date: iso,
        status: (r?.engagement_status as "engaged" | "partial" | "silent" | undefined) ?? "no_data",
        compliance_pct: r?.compliance_pct != null ? Number(r.compliance_pct) : null,
        deviation_kcal: r?.deviation_kcal != null ? Number(r.deviation_kcal) : null,
        meals_logged: r?.meals_logged ?? 0,
      meals_total: r?.meals_total ?? 0,
      });
    }

    // Compute current silent streak (trailing silent/no_data days)
    let silentStreak = 0;
    for (let i = series.length - 1; i >= 0; i--) {
      if (series[i].status === "silent" || series[i].status === "no_data") silentStreak++;
      else break;
    }

    const engaged = series.filter((s) => s.status === "engaged").length;
    const partial = series.filter((s) => s.status === "partial").length;
    const silent = series.filter((s) => s.status === "silent").length;
    const noData = series.filter((s) => s.status === "no_data").length;

    return {
      clientId,
      from: fromIso,
      to: toIso,
      days,
      series,
      stats: { engaged, partial, silent, no_data: noData, silent_streak: silentStreak },
    };
  });

// ============================================
// 10. Get attention clients — staff dashboard widget
// Returns active clients ranked by silent_streak desc + low compliance.
// ============================================
export const getAttentionClients = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: { limit?: number } | undefined) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const limit = Math.min(Math.max(data.limit ?? 20, 5), 50);

    // Verify staff
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isStaff = roles?.some((r) => r.role === "dietitian" || r.role === "super_admin");
    if (!isStaff) throw new Error("Yetkisiz");

    // Active clients with active plan
    const { data: clients } = await supabase
      .from("clients")
      .select("id, full_name, phone")
      .eq("is_active", true);

    if (!clients || clients.length === 0) return { items: [] };

    const today = new Date();
    const fromIso = new Date(today.getTime() - 7 * 86400000).toISOString().slice(0, 10);

    // Pull last summary per client (most recent within last 14 days for streak; last 7 for avg)
    const since = new Date(today.getTime() - 14 * 86400000).toISOString().slice(0, 10);
    const { data: sums } = await supabase
      .from("daily_compliance_summary")
      .select("client_id, summary_date, engagement_status, compliance_pct, silent_days_streak")
      .gte("summary_date", since)
      .order("summary_date", { ascending: false });

    type Item = {
      client_id: string;
      full_name: string;
      phone: string | null;
      silent_streak: number;
      compliance_7d: number | null;
      last_summary_date: string | null;
      severity: "high" | "medium" | "low" | "ok";
    };
    const out: Item[] = [];

    for (const c of clients) {
      const rows = (sums ?? []).filter((s) => s.client_id === c.id);
      const latest = rows[0];
      const silentStreak = latest?.silent_days_streak ?? 0;
      const last7 = rows.filter((r) => r.summary_date >= fromIso && r.compliance_pct != null);
      const avg7 =
        last7.length > 0
          ? Math.round(
              (last7.reduce((s, r) => s + Number(r.compliance_pct), 0) / last7.length) * 10
            ) / 10
          : null;
      const severity: Item["severity"] =
        silentStreak >= 7
          ? "high"
          : silentStreak >= 5
          ? "medium"
          : silentStreak >= 3
          ? "low"
          : avg7 != null && avg7 < 50
          ? "low"
          : "ok";
      if (severity !== "ok") {
        out.push({
          client_id: c.id,
          full_name: c.full_name,
          phone: c.phone,
          silent_streak: silentStreak,
          compliance_7d: avg7,
          last_summary_date: latest?.summary_date ?? null,
          severity,
        });
      }
    }

    out.sort((a, b) => {
      const sevRank = { high: 3, medium: 2, low: 1, ok: 0 } as const;
      if (sevRank[a.severity] !== sevRank[b.severity]) return sevRank[b.severity] - sevRank[a.severity];
      if (a.silent_streak !== b.silent_streak) return b.silent_streak - a.silent_streak;
      return (a.compliance_7d ?? 0) - (b.compliance_7d ?? 0);
    });

    return { items: out.slice(0, limit) };
  });
