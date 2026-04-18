// Pure server-side helpers for adaptive meal scheduling and compliance.
// No createServerFn here — only logic imported by .functions.ts modules.

export type MealType =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "evening_snack";

export type PlannedMeal = {
  name?: string;
  meal_type?: MealType | string;
  type?: string;
  kcal?: number;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
};

export type PlannedDay = {
  day?: number | string;
  date?: string;
  meals?: PlannedMeal[];
};

export type PlanData = {
  days?: PlannedDay[];
};

const MEAL_TYPE_FALLBACK: MealType[] = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "evening_snack",
];

export function normalizeMealType(raw: unknown, idx: number): MealType {
  if (typeof raw === "string") {
    const lower = raw.toLowerCase().trim();
    if (MEAL_TYPE_FALLBACK.includes(lower as MealType)) return lower as MealType;
    if (lower.includes("kahvalt")) return "breakfast";
    if (lower.includes("öğle") || lower.includes("ogle") || lower.includes("lunch")) return "lunch";
    if (lower.includes("akşam") || lower.includes("aksam") || lower.includes("dinner")) return "dinner";
    if (lower.includes("ara") && lower.includes("sabah")) return "morning_snack";
    if (lower.includes("ikindi") || (lower.includes("ara") && idx >= 3)) return "afternoon_snack";
    if (lower.includes("gece") || lower.includes("evening")) return "evening_snack";
  }
  return MEAL_TYPE_FALLBACK[Math.min(idx, MEAL_TYPE_FALLBACK.length - 1)];
}

/**
 * Pick the planned day for a given target date.
 * Tries date match first, then day index modulo days.length, then first day.
 */
export function pickPlannedDay(plan: PlanData | null | undefined, targetDate: Date): PlannedDay | null {
  const days = plan?.days;
  if (!Array.isArray(days) || days.length === 0) return null;
  const iso = targetDate.toISOString().slice(0, 10);
  const byDate = days.find((d) => d?.date === iso);
  if (byDate) return byDate;
  // Cycle by day-of-week or sequence
  const idx = Math.floor((targetDate.getTime() / (1000 * 60 * 60 * 24))) % days.length;
  return days[(idx + days.length) % days.length] ?? days[0];
}

export type ScheduleRow = {
  client_id: string;
  plan_id: string;
  schedule_date: string;
  meal_index: number;
  meal_type: MealType;
  planned_name: string | null;
  planned_kcal: number | null;
  planned_protein_g: number | null;
  planned_carbs_g: number | null;
  planned_fat_g: number | null;
};

export function buildScheduleRowsForDate(opts: {
  clientId: string;
  planId: string;
  plan: PlanData | null;
  date: Date;
}): ScheduleRow[] {
  const day = pickPlannedDay(opts.plan, opts.date);
  if (!day || !Array.isArray(day.meals) || day.meals.length === 0) return [];
  const iso = opts.date.toISOString().slice(0, 10);
  return day.meals.map((meal, idx) => ({
    client_id: opts.clientId,
    plan_id: opts.planId,
    schedule_date: iso,
    meal_index: idx,
    meal_type: normalizeMealType(meal?.meal_type ?? meal?.type, idx),
    planned_name: meal?.name ?? null,
    planned_kcal: numOrNull(meal?.kcal ?? meal?.calories),
    planned_protein_g: numOrNull(meal?.protein_g),
    planned_carbs_g: numOrNull(meal?.carbs_g),
    planned_fat_g: numOrNull(meal?.fat_g),
  }));
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ============================================
// ADAPTATION ENGINE
// ============================================

export type ScheduleMeal = {
  id: string;
  meal_index: number;
  status: string;
  planned_kcal: number | null;
  planned_protein_g: number | null;
  planned_carbs_g: number | null;
  planned_fat_g: number | null;
  actual_kcal: number | null;
  actual_protein_g: number | null;
  actual_carbs_g: number | null;
  actual_fat_g: number | null;
  adapted: boolean;
  adapted_from_kcal: number | null;
};

export type AdaptationResult = {
  adapted: Array<{
    id: string;
    new_kcal: number;
    new_protein_g: number | null;
    new_carbs_g: number | null;
    new_fat_g: number | null;
    from_kcal: number;
    reason: string;
  }>;
  warnings: string[];
  skipped: boolean;
  reason?: string;
};

/**
 * Adapt remaining meals for the day so daily kcal target is met.
 * Rules:
 *  - Need at least 1 logged meal (followed/deviated/skipped) to adapt
 *  - Remaining meals scaled within ±20% band
 *  - Protein target preserved (never reduce protein)
 *  - Min per-meal kcal = 50% planned, max = 150% planned
 *  - If overall day deviation > ±20%, flag warning, no auto-adapt of magnitude
 */
export function computeDailyAdaptation(opts: {
  meals: ScheduleMeal[];
  dailyTargetKcal: number;
}): AdaptationResult {
  const { meals, dailyTargetKcal } = opts;
  const logged = meals.filter((m) => m.status === "completed" || m.status === "deviated" || m.status === "skipped");
  const remaining = meals.filter((m) => m.status === "planned");

  if (logged.length === 0) {
    return { adapted: [], warnings: [], skipped: true, reason: "Henüz hiç öğün loglanmadı" };
  }
  if (remaining.length === 0) {
    return { adapted: [], warnings: [], skipped: true, reason: "Adapte edilecek kalan öğün yok" };
  }
  if (!dailyTargetKcal || dailyTargetKcal <= 0) {
    return { adapted: [], warnings: ["Günlük kalori hedefi tanımsız"], skipped: true };
  }

  const consumed = logged.reduce((s, m) => s + (Number(m.actual_kcal) || 0), 0);
  const remainingPlanned = remaining.reduce((s, m) => s + (Number(m.planned_kcal) || 0), 0);
  const remainingTarget = dailyTargetKcal - consumed;

  if (remainingPlanned <= 0) {
    return { adapted: [], warnings: [], skipped: true, reason: "Kalan plan kalori toplamı 0" };
  }

  const overallDeviationPct = ((dailyTargetKcal - (consumed + remainingPlanned)) / dailyTargetKcal) * 100;
  const warnings: string[] = [];
  if (Math.abs(overallDeviationPct) > 20) {
    warnings.push(
      `Günlük sapma %${overallDeviationPct.toFixed(0)} — diyetisyenine bildirilmesi önerilir`
    );
  }

  // Need at least one logged meal beyond just skips for sensible scaling
  const partialData = logged.length < (logged.length + remaining.length) / 2;

  // Scale factor for remaining meals
  let scale = remainingTarget / remainingPlanned;
  // Clamp to ±20% if data is partial, otherwise allow ±50% but clamp per-meal min/max
  const maxScale = partialData ? 1.2 : 1.5;
  const minScale = partialData ? 0.8 : 0.5;
  scale = Math.max(minScale, Math.min(maxScale, scale));

  if (Math.abs(scale - 1) < 0.05) {
    return { adapted: [], warnings, skipped: true, reason: "Sapma %5'in altında, adaptasyon gereksiz" };
  }

  const adapted = remaining
    .map((m) => {
      const fromKcal = Number(m.planned_kcal) || 0;
      if (fromKcal <= 0) return null;
      let newKcal = fromKcal * scale;
      // Per-meal hard floors/ceilings
      newKcal = Math.max(fromKcal * 0.5, Math.min(fromKcal * 1.5, newKcal));
      const reason = scale > 1
        ? `Önceki öğünlerden ${Math.round((1 - 1 / scale) * 100)}% açık var`
        : `Önceki öğünlerden ${Math.round((1 - scale) * 100)}% fazla alındı`;

      // Macro adaptation: protein preserved (or slightly increased), kcal change from carbs/fat
      const plannedP = Number(m.planned_protein_g) || 0;
      const plannedC = Number(m.planned_carbs_g) || 0;
      const plannedF = Number(m.planned_fat_g) || 0;
      const newProtein = scale >= 1 ? plannedP * Math.min(scale, 1.15) : plannedP; // never reduce protein
      // Distribute remaining kcal change to carbs/fat proportionally
      const kcalFromProtein = newProtein * 4;
      const kcalRemainder = Math.max(0, newKcal - kcalFromProtein);
      const carbsFatPlannedKcal = plannedC * 4 + plannedF * 9;
      const newCarbs = carbsFatPlannedKcal > 0
        ? (kcalRemainder * (plannedC * 4 / carbsFatPlannedKcal)) / 4
        : plannedC;
      const newFat = carbsFatPlannedKcal > 0
        ? (kcalRemainder * (plannedF * 9 / carbsFatPlannedKcal)) / 9
        : plannedF;

      return {
        id: m.id,
        new_kcal: Math.round(newKcal),
        new_protein_g: plannedP > 0 ? Math.round(newProtein * 10) / 10 : null,
        new_carbs_g: plannedC > 0 ? Math.round(newCarbs * 10) / 10 : null,
        new_fat_g: plannedF > 0 ? Math.round(newFat * 10) / 10 : null,
        from_kcal: Math.round(fromKcal),
        reason,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return { adapted, warnings, skipped: false };
}

// ============================================
// COMPLIANCE & ENGAGEMENT
// ============================================

export type DailyComplianceResult = {
  total_planned_kcal: number;
  total_actual_kcal: number;
  deviation_kcal: number;
  compliance_pct: number | null;
  meals_total: number;
  meals_followed: number;
  meals_deviated: number;
  meals_skipped: number;
  meals_logged: number;
  engagement_status: "engaged" | "partial" | "silent";
};

export function computeDailyCompliance(meals: ScheduleMeal[]): DailyComplianceResult {
  const total = meals.length;
  const followed = meals.filter((m) => m.status === "completed").length;
  const deviated = meals.filter((m) => m.status === "deviated").length;
  const skipped = meals.filter((m) => m.status === "skipped").length;
  const logged = followed + deviated + skipped;

  const plannedKcal = meals.reduce((s, m) => s + (Number(m.planned_kcal) || 0), 0);
  const actualKcal = meals.reduce(
    (s, m) => s + (m.status === "skipped" ? 0 : Number(m.actual_kcal) || 0),
    0
  );

  const engagementStatus: "engaged" | "partial" | "silent" =
    logged === 0 ? "silent" : logged / total >= 0.5 ? "engaged" : "partial";

  // CRITICAL: null compliance when silent — never assume 0% (would corrupt weekly avg)
  const compliancePct =
    engagementStatus === "silent"
      ? null
      : Math.round(((followed * 100 + deviated * 60) / total) * 10) / 10;

  return {
    total_planned_kcal: Math.round(plannedKcal),
    total_actual_kcal: Math.round(actualKcal),
    deviation_kcal: Math.round(actualKcal - plannedKcal),
    compliance_pct: compliancePct,
    meals_total: total,
    meals_followed: followed,
    meals_deviated: deviated,
    meals_skipped: skipped,
    meals_logged: logged,
    engagement_status: engagementStatus,
  };
}
