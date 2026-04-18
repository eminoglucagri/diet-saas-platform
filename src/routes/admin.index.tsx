import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Users, CalendarDays, FileText, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AttentionClientsWidget } from "@/components/admin/AttentionClientsWidget";

export const Route = createFileRoute("/admin/")({
  component: Dashboard,
});

function Dashboard() {
  const [stats, setStats] = useState({ clients: 0, todayApts: 0, posts: 0, plans: 0 });
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [c, a, p, dp, ra] = await Promise.all([
        supabase.from("clients").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("appointments").select("id", { count: "exact", head: true }).eq("appointment_date", today),
        supabase.from("blog_posts").select("id", { count: "exact", head: true }),
        supabase.from("diet_plans").select("id", { count: "exact", head: true }),
        supabase.from("appointments").select("*").order("appointment_date", { ascending: false }).limit(5),
      ]);
      setStats({ clients: c.count ?? 0, todayApts: a.count ?? 0, posts: p.count ?? 0, plans: dp.count ?? 0 });
      setRecent(ra.data ?? []);
    })();
  }, []);

  const cards = [
    { label: "Aktif danışan", value: stats.clients, icon: Users, color: "text-brand" },
    { label: "Bugünkü randevu", value: stats.todayApts, icon: CalendarDays, color: "text-accent-foreground" },
    { label: "Diyet planı", value: stats.plans, icon: Sparkles, color: "text-brand" },
    { label: "Blog yazısı", value: stats.posts, icon: FileText, color: "text-brand" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hoş geldiniz</h1>
        <p className="text-muted-foreground">Pratiğinize genel bakış</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <c.icon className={`h-5 w-5 ${c.color}`} />
            </div>
            <p className="mt-3 text-3xl font-bold">{c.value}</p>
            <p className="text-sm text-muted-foreground">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AttentionClientsWidget />

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold">Son randevular</h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Henüz randevu yok.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium">{r.client_name}</p>
                    <p className="text-xs text-muted-foreground">{r.appointment_date} · {r.start_time}</p>
                  </div>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs">{r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
