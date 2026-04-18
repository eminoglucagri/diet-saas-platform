import { useEffect, useState } from "react";
import { Loader2, Activity, AlertTriangle } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getEngagementSeries } from "@/server/adaptive.functions";

type Cell = {
  date: string;
  status: "engaged" | "partial" | "silent" | "no_data";
  compliance_pct: number | null;
  deviation_kcal: number | null;
  meals_logged: number;
  meals_total: number;
};

const STATUS_STYLES: Record<Cell["status"], string> = {
  engaged: "bg-emerald-500/80 hover:bg-emerald-500",
  partial: "bg-amber-400/80 hover:bg-amber-400",
  silent: "bg-rose-500/70 hover:bg-rose-500",
  no_data: "bg-muted hover:bg-muted-foreground/20",
};

const STATUS_LABEL: Record<Cell["status"], string> = {
  engaged: "Aktif",
  partial: "Kısmi",
  silent: "Sessiz",
  no_data: "Veri yok",
};

export function EngagementHeatmap({ clientId }: { clientId: string }) {
  const fetchSeries = useServerFn(getEngagementSeries);
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<Cell[]>([]);
  const [stats, setStats] = useState<{ engaged: number; partial: number; silent: number; no_data: number; silent_streak: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchSeries({ data: { clientId, days: 30 } })
      .then((res) => {
        if (cancelled) return;
        setSeries(res.series as Cell[]);
        setStats(res.stats);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [clientId, fetchSeries]);

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-brand" />
          <h2 className="text-lg font-semibold">30 Günlük Engagement</h2>
        </div>
        {stats && (
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge color="emerald" label={`${stats.engaged} aktif`} />
            <Badge color="amber" label={`${stats.partial} kısmi`} />
            <Badge color="rose" label={`${stats.silent} sessiz`} />
            <Badge color="muted" label={`${stats.no_data} veri yok`} />
          </div>
        )}
      </div>

      {loading && (
        <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Yükleniyor...
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-15 gap-1.5 sm:grid-cols-30" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}>
            {series.map((c) => (
              <div
                key={c.date}
                className={`group relative aspect-square rounded-sm transition-colors ${STATUS_STYLES[c.status]}`}
                title={tooltipText(c)}
              >
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-lg group-hover:block">
                  {tooltipText(c)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{series[0]?.date}</span>
            <div className="flex items-center gap-2">
              <Legend className={STATUS_STYLES.silent} label="Sessiz" />
              <Legend className={STATUS_STYLES.partial} label="Kısmi" />
              <Legend className={STATUS_STYLES.engaged} label="Aktif" />
            </div>
            <span>{series[series.length - 1]?.date}</span>
          </div>
        </>
      )}
    </section>
  );
}

function tooltipText(c: Cell): string {
  const date = new Date(c.date).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  if (c.status === "no_data") return `${date} · veri yok`;
  const parts = [date, STATUS_LABEL[c.status]];
  if (c.compliance_pct != null) parts.push(`%${Math.round(c.compliance_pct)}`);
  if (c.meals_total > 0) parts.push(`${c.meals_logged}/${c.meals_total} öğün`);
  return parts.join(" · ");
}

function Badge({ color, label }: { color: "emerald" | "amber" | "rose" | "muted"; label: string }) {
  const map = {
    emerald: "bg-emerald-500/15 text-emerald-700",
    amber: "bg-amber-500/15 text-amber-700",
    rose: "bg-rose-500/15 text-rose-700",
    muted: "bg-muted text-muted-foreground",
  } as const;
  return <span className={`rounded-full px-2 py-0.5 ${map[color]}`}>{label}</span>;
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-block h-2.5 w-2.5 rounded-sm ${className}`} />
      {label}
    </span>
  );
}
