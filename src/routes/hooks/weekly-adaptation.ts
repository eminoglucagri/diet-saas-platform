import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  aggregateWeek,
  decideWeeklyAdaptation,
  getWeekStart,
  isoDaysBefore,
  type AdaptationDecision,
  type DailySummaryRow,
  type WeeklyAggregate,
} from "@/server/adaptive.weekly.server";

function buildClientSummaryMessage(opts: {
  decision: AdaptationDecision;
  agg: WeeklyAggregate;
  weekStart: string;
  weekEnd: string;
}): string | null {
  const { decision, agg, weekStart, weekEnd } = opts;
  const fmt = (iso: string) =>
    new Date(iso + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  const range = `${fmt(weekStart)}–${fmt(weekEnd)}`;
  const compliance = agg.compliance_pct != null ? `%${Math.round(agg.compliance_pct)}` : "—";
  const dataDays = agg.engaged_days + agg.partial_days;

  const header = `📊 Haftalık özet (${range})\n• ${agg.engaged_days} aktif gün, ${agg.partial_days} kısmi, ${agg.silent_days} sessiz\n• Ortalama uyum: ${compliance}\n• Sapma: ${agg.weekly_deviation_kcal > 0 ? "+" : ""}${agg.weekly_deviation_kcal} kcal`;

  if (decision.action === "pause") {
    return `${header}\n\n⏸️ Bu hafta hiç loglama olmadığı için planın geçici olarak duraklatıldı. Diyetisyenin yakında seninle iletişime geçecek.`;
  }
  if (decision.action === "skip") {
    if (dataDays < 3) {
      return `${header}\n\nℹ️ Yeterli veri olmadığı için bu hafta plan değişikliği yapılmadı. Daha çok loglama yaparsan adaptasyon devreye girer 💪`;
    }
    return `${header}\n\n✅ Hedeflerin uyum sınırlarında — günlük kalori hedefin ${decision.from_daily_target ?? "—"} kcal olarak korundu.`;
  }
  // adapt
  return `${header}\n\n🔄 Hedefin güncellendi: ${decision.from_daily_target} → ${decision.new_daily_target} kcal/gün.\n${decision.reason}`;
}


/**
 * Cron-triggered weekly adaptation runner.
 * Schedule: Mondays 03:00 TR — processes the week that just ended (Mon..Sun).
 * Auth: Bearer <SUPABASE_PUBLISHABLE_KEY> + Lovable-Context: cron header.
 */
export const Route = createFileRoute("/hooks/weekly-adaptation")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization");
        const token = authHeader?.replace("Bearer ", "");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!token || !expected || token !== expected) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const today = new Date();
        const thisWeekStart = getWeekStart(today);
        const weekStart = isoDaysBefore(thisWeekStart, 7);
        const weekEnd = isoDaysBefore(weekStart, -6);

        // Find all active clients with an active plan
        const { data: plans, error: plansErr } = await supabaseAdmin
          .from("diet_plans")
          .select("id, client_id, daily_calorie_target, weekly_adaptive_enabled, status")
          .eq("is_active", true)
          .neq("status", "archived");

        if (plansErr) {
          return new Response(JSON.stringify({ error: plansErr.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const results: Array<{
          clientId: string;
          planId: string;
          action: string;
          reason?: string;
          from?: number | null;
          to?: number | null;
        }> = [];

        // Resolve a sender (any dietitian/super_admin) for system summary messages
        const { data: dietitianRoles } = await supabaseAdmin
          .from("user_roles")
          .select("user_id")
          .in("role", ["dietitian", "super_admin"])
          .limit(1);
        const systemSenderId = dietitianRoles?.[0]?.user_id ?? null;

        async function postWeeklySummaryMessage(
          clientId: string,
          summary: string
        ) {
          if (!systemSenderId) return;
          await supabaseAdmin.from("messages").insert({
            client_id: clientId,
            sender_id: systemSenderId,
            sender_role: "dietitian",
            content: summary,
            attachment_type: "system_summary",
          });
        }

        for (const plan of plans ?? []) {
          try {
            // 1. Aggregate the week
            const { data: rows } = await supabaseAdmin
              .from("daily_compliance_summary")
              .select(
                "summary_date, engagement_status, compliance_pct, total_planned_kcal, total_actual_kcal, deviation_kcal, plan_id"
              )
              .eq("client_id", plan.client_id)
              .gte("summary_date", weekStart)
              .lte("summary_date", weekEnd)
              .order("summary_date", { ascending: true });

            const agg = aggregateWeek({
              weekStart,
              rows: (rows ?? []) as DailySummaryRow[],
            });

            // 2. Upsert weekly summary
            const { data: weekly, error: upErr } = await supabaseAdmin
              .from("weekly_compliance_summary")
              .upsert(
                {
                  client_id: plan.client_id,
                  plan_id: plan.id,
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
              )
              .select()
              .single();

            if (upErr || !weekly) {
              results.push({
                clientId: plan.client_id,
                planId: plan.id,
                action: "error",
                reason: upErr?.message ?? "weekly upsert failed",
              });
              continue;
            }

            // 3. Decide adaptation
            const decision = decideWeeklyAdaptation({
              agg,
              currentDailyTarget: plan.daily_calorie_target ?? null,
              weeklyAdaptiveEnabled: plan.weekly_adaptive_enabled,
            });

            // 4. Apply
            if (decision.action === "pause") {
              await supabaseAdmin
                .from("diet_plans")
                .update({ status: "paused" })
                .eq("id", plan.id);
              await supabaseAdmin
                .from("weekly_compliance_summary")
                .update({
                  adapted_for_next_week: false,
                  adaptation_notes: decision.reason + " | " + decision.notes,
                })
                .eq("id", weekly.id);
            } else if (decision.action === "adapt" && decision.new_daily_target) {
              await supabaseAdmin
                .from("diet_plans")
                .update({ daily_calorie_target: decision.new_daily_target })
                .eq("id", plan.id);
              await supabaseAdmin
                .from("weekly_compliance_summary")
                .update({
                  adapted_for_next_week: true,
                  adaptation_notes: decision.reason + " | " + decision.notes,
                })
                .eq("id", weekly.id);
            } else {
              await supabaseAdmin
                .from("weekly_compliance_summary")
                .update({
                  adapted_for_next_week: false,
                  adaptation_notes: decision.reason + " | " + decision.notes,
                })
                .eq("id", weekly.id);
            }

            // 5. Notify the client with a friendly summary
            const summaryMsg = buildClientSummaryMessage({
              decision,
              agg,
              weekStart,
              weekEnd,
            });
            if (summaryMsg) {
              await postWeeklySummaryMessage(plan.client_id, summaryMsg);
            }

            results.push({
              clientId: plan.client_id,
              planId: plan.id,
              action: decision.action,
              reason: decision.reason,
              from: decision.from_daily_target,
              to: decision.new_daily_target,
            });
          } catch (e) {
            results.push({
              clientId: plan.client_id,
              planId: plan.id,
              action: "error",
              reason: e instanceof Error ? e.message : String(e),
            });
          }
        }

        return new Response(
          JSON.stringify({
            ok: true,
            weekStart,
            weekEnd,
            processed: results.length,
            results,
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },
    },
  },
});
