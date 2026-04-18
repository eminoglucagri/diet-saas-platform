import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Sparkles, Search, ShieldCheck, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/diyet-planlari/")({
  component: DietPlansList,
});

const CATEGORY_LABEL: Record<string, string> = { general: "Genel", weight: "Kilo", medical: "Tıbbi" };

function DietPlansList() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "passive">("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");

  useEffect(() => {
    supabase
      .from("diet_plans")
      .select("*, clients(id,full_name), method:diet_methods(name,category)")
      .order("created_at", { ascending: false })
      .then(({ data }) => setItems(data ?? []));
  }, []);

  const methodOptions = useMemo(() => {
    const set = new Map<string, string>();
    items.forEach((p: any) => {
      const m = Array.isArray(p.method) ? p.method[0] : p.method;
      if (m?.name) set.set(m.name, m.name);
    });
    return Array.from(set.values());
  }, [items]);

  const filtered = items.filter((p: any) => {
    const m = Array.isArray(p.method) ? p.method[0] : p.method;
    const clientName = (Array.isArray(p.clients) ? p.clients[0] : p.clients)?.full_name ?? "";
    if (q && !`${p.title} ${clientName}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (activeFilter === "active" && !p.is_active) return false;
    if (activeFilter === "passive" && p.is_active) return false;
    if (methodFilter !== "all" && m?.name !== methodFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">AI Diyet Planları</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} / {items.length} plan</p>
        </div>
        <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to="/admin/diyet-planlari/yeni"><Sparkles className="mr-1 h-4 w-4" /> Yeni Plan Üret</Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Başlık veya danışan ara..." className="pl-9" />
        </div>
        <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value as any)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="all">Tümü</option>
          <option value="active">Aktif</option>
          <option value="passive">Pasif</option>
        </select>
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="all">Tüm metodlar</option>
          {methodOptions.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p: any) => {
          const m = Array.isArray(p.method) ? p.method[0] : p.method;
          const c = Array.isArray(p.clients) ? p.clients[0] : p.clients;
          const v = p.plan_data?.validation;
          return (
            <div key={p.id} className="rounded-xl border border-border bg-card p-5 transition-all hover:border-brand/40 hover:shadow-md">
              <Link to={"/admin/diyet-planlari/$id" as string} params={{ id: p.id }} className="block">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {p.ai_generated && <Sparkles className="h-4 w-4 shrink-0 text-brand" />}
                    <h3 className="truncate font-semibold">{p.title}</h3>
                  </div>
                  {p.is_active ? (
                    <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700">Aktif</span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">Pasif</span>
                  )}
                </div>
              </Link>
              {c && (
                <Link to={"/admin/danisanlar/$id" as string} params={{ id: c.id }}
                  className="mt-1 block text-sm text-muted-foreground hover:text-brand">
                  {c.full_name}
                </Link>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m?.name && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">{m.name}</span>}
                {m?.category && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">{CATEGORY_LABEL[m.category] ?? m.category}</span>}
                {p.phase && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">Faz: {p.phase}</span>}
                {v && (
                  <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${v.ok ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-700"}`}>
                    <ShieldCheck className="h-2.5 w-2.5" /> {v.ok ? "Tam uyum" : "Kısmi uyum"}
                  </span>
                )}
                {p.medical_review_required && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                    <AlertTriangle className="h-2.5 w-2.5" /> Tıbbi
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {p.daily_calorie_target ? `${p.daily_calorie_target} kcal/gün · ` : ""}
                {new Date(p.created_at).toLocaleDateString("tr-TR")}
              </p>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="md:col-span-3 rounded-xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            {items.length === 0 ? (
              <>Henüz plan yok. <Link to="/admin/diyet-planlari/yeni" className="text-brand hover:underline">İlk planı üret</Link></>
            ) : "Filtreye uyan plan bulunamadı."}
          </div>
        )}
      </div>
    </div>
  );
}
