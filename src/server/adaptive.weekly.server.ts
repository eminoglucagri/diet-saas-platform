// Pure helpers for weekly compliance aggregation and next-week adaptation.
// No createServerFn here — only logic imported by .functions.ts modules.

export type DailySummaryRow = {
  summary_date: string;
  engagement_status: string; // 'engaged' | 'partial' | 'silent'
  compliance_pct: number | null;
  total_planned_kcal: number | null;
  total_actual_kcal: number | null;
  deviation_kcal: number | null;
};

export type WeeklyAggregate = {
  week_start: string; // ISO date (Monday)
  engaged_days: number;
  partial_days: number;
  silent_days: number;
  total_planned_kcal: number;
  total_actual_kcal: number;
  weekly_deviation_kcal: number;
  compliance_pct: number | null; // null when no engaged/partial day
  avg_daily_deviation_pct: number | null; // null when planned ~0
};

/** Get ISO Monday for a given date (UTC). */
export function getWeekStart(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? -6 : 1 - day; // shift to Monday
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

/** ISO date N days before given iso date (UTC). */
export function isoDaysBefore(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function aggregateWeek(opts: {
  weekStart: string;
  rows: DailySummaryRow[];
}): WeeklyAggregate {
  const { weekStart, rows } = opts;
  let engaged = 0;
  let partial = 0;
  let silent = 0;
  let planned = 0;
  let actual = 0;
  let weighedComplianceSum = 0;
  let weighedDays = 0;

  for (const r of rows) {
    if (r.engagement_status === "engaged") engaged++;
    else if (r.engagement_status === "partial") partial++;
    else silent++;

    planned += Number(r.total_planned_kcal) || 0;
    actual += Number(r.total_actual_kcal) || 0;

    if (r.compliance_pct !== null && r.compliance_pct !== undefined) {
      weighedComplianceSum += Number(r.compliance_pct);
      weighedDays++;
    }
  }

  const deviation = actual - planned;
  const compliancePct =
    weighedDays > 0 ? Math.round((weighedComplianceSum / weighedDays) * 10) / 10 : null;
  const avgDailyDeviationPct =
    planned > 0 ? Math.round((deviation / planned) * 1000) / 10 : null;

  return {
    week_start: weekStart,
    engaged_days: engaged,
    partial_days: partial,
    silent_days: silent,
    total_planned_kcal: Math.round(planned),
    total_actual_kcal: Math.round(actual),
    weekly_deviation_kcal: Math.round(deviation),
    compliance_pct: compliancePct,
    avg_daily_deviation_pct: avgDailyDeviationPct,
  };
}

export type AdaptationDecision = {
  action: "adapt" | "skip" | "pause";
  new_daily_target: number | null;
  from_daily_target: number | null;
  scale: number; // 1.0 = no change
  reason: string;
  notes: string;
};

/**
 * Decide whether to adapt next week's daily target.
 * Rules:
 *  - silent_days >= 7  → recommend pause (no adapt)
 *  - engaged + partial < 3 → skip (insufficient data)
 *  - |avg_daily_deviation_pct| < 8 → skip (within tolerance)
 *  - otherwise scale current target by (1 + clamp(deviation_pct/200, -0.10, +0.10))
 *    (half-correction, capped ±10% per week to avoid yo-yo)
 */
export function decideWeeklyAdaptation(opts: {
  agg: WeeklyAggregate;
  currentDailyTarget: number | null;
  weeklyAdaptiveEnabled: boolean;
}): AdaptationDecision {
  const { agg, currentDailyTarget, weeklyAdaptiveEnabled } = opts;

  if (!weeklyAdaptiveEnabled) {
    return {
      action: "skip",
      new_daily_target: null,
      from_daily_target: currentDailyTarget,
      scale: 1,
      reason: "Haftalık adaptasyon kapalı",
      notes: "",
    };
  }
  if (agg.silent_days >= 7) {
    return {
      action: "pause",
      new_daily_target: null,
      from_daily_target: currentDailyTarget,
      scale: 1,
      reason: "7 gün üst üste loglama yok — plan duraklatıldı",
      notes: `Sessiz: ${agg.silent_days}, engaged: ${agg.engaged_days}`,
    };
  }
  const dataDays = agg.engaged_days + agg.partial_days;
  if (dataDays < 3) {
    return {
      action: "skip",
      new_daily_target: null,
      from_daily_target: currentDailyTarget,
      scale: 1,
      reason: "Yetersiz veri (3 günden az aktif log)",
      notes: `Engaged: ${agg.engaged_days}, partial: ${agg.partial_days}, silent: ${agg.silent_days}`,
    };
  }
  if (!currentDailyTarget || currentDailyTarget <= 0) {
    return {
      action: "skip",
      new_daily_target: null,
      from_daily_target: currentDailyTarget,
      scale: 1,
      reason: "Mevcut günlük hedef tanımsız",
      notes: "",
    };
  }
  const dev = agg.avg_daily_deviation_pct ?? 0;
  if (Math.abs(dev) < 8) {
    return {
      action: "skip",
      new_daily_target: null,
      from_daily_target: currentDailyTarget,
      scale: 1,
      reason: `Sapma %${dev.toFixed(1)} — tolerans dahilinde`,
      notes: `Engaged: ${agg.engaged_days}/7, uyum %${agg.compliance_pct ?? "?"}`,
    };
  }
  // Half-correction toward observed actual, capped at ±10%
  const rawScale = 1 + dev / 200;
  const scale = Math.max(0.9, Math.min(1.1, rawScale));
  const newTarget = Math.round(currentDailyTarget * scale);
  const direction = scale > 1 ? "artırıldı" : "azaltıldı";
  return {
    action: "adapt",
    new_daily_target: newTarget,
    from_daily_target: currentDailyTarget,
    scale: Math.round(scale * 1000) / 1000,
    reason: `Ortalama sapma %${dev.toFixed(1)} — günlük hedef ${direction} (${currentDailyTarget} → ${newTarget} kcal)`,
    notes: `Engaged: ${agg.engaged_days}/7, partial: ${agg.partial_days}, silent: ${agg.silent_days}, uyum %${agg.compliance_pct ?? "?"}`,
  };
}
