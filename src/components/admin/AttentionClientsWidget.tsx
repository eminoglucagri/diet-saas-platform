import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, BellOff, Phone, Loader2, Users } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getAttentionClients } from "@/server/adaptive.functions";

type Item = {
  client_id: string;
  full_name: string;
  phone: string | null;
  silent_streak: number;
  compliance_7d: number | null;
  last_summary_date: string | null;
  severity: "high" | "medium" | "low" | "ok";
};

const SEVERITY_STYLES: Record<Item["severity"], string> = {
  high: "border-l-rose-500 bg-rose-500/5",
  medium: "border-l-orange-500 bg-orange-500/5",
  low: "border-l-amber-500 bg-amber-500/5",
  ok: "border-l-muted",
};

const SEVERITY_DOT: Record<Item["severity"], string> = {
  high: "bg-rose-500",
  medium: "bg-orange-500",
  low: "bg-amber-500",
  ok: "bg-muted",
};

export function AttentionClientsWidget() {
  const fetchAttention = useServerFn(getAttentionClients);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAttention({ data: { limit: 10 } })
      .then((res) => !cancelled && setItems(res.items as Item[]))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [fetchAttention]);

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <h2 className="text-lg font-semibold">Dikkat Gereken Danışanlar</h2>
        </div>
        <span className="text-xs text-muted-foreground">{items.length} danışan</span>
      </div>

      {loading && (
        <div className="flex h-20 items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Yükleniyor...
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
          <Users className="h-8 w-8 opacity-50" />
          <p>Tüm danışanlar yolunda — sessiz kalan veya uyumu düşük yok.</p>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it) => (
            <li
              key={it.client_id}
              className={`group flex items-center gap-3 rounded-lg border-l-4 border border-border px-3 py-2.5 transition-colors hover:bg-accent/40 ${SEVERITY_STYLES[it.severity]}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[it.severity]}`} />
              <Link
                to="/admin/danisanlar/$id"
                params={{ id: it.client_id }}
                className="min-w-0 flex-1"
              >
                <p className="truncate font-medium group-hover:underline">{it.full_name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {it.silent_streak > 0 && (
                    <>
                      <BellOff className="mr-1 inline h-3 w-3" />
                      {it.silent_streak} gün sessiz
                    </>
                  )}
                  {it.silent_streak > 0 && it.compliance_7d != null && " · "}
                  {it.compliance_7d != null && <>%{Math.round(it.compliance_7d)} uyum (7g)</>}
                </p>
              </Link>
              {it.phone && (
                <a
                  href={`tel:${it.phone}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-accent"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Phone className="h-3 w-3" /> Ara
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
