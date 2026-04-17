import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, Sparkles, User as UserIcon, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/panel/")({
  head: () => ({ meta: [{ title: "Danışan Paneli" }, { name: "robots", content: "noindex" }] }),
  component: ClientPanel,
});

function ClientPanel() {
  const { user, loading, signOut } = useAuth();
  const nav = useNavigate();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [client, setClient] = useState<any>(null);

  useEffect(() => {
    if (!loading && !user) nav({ to: "/giris" });
  }, [user, loading, nav]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("*").eq("user_id", user.id).maybeSingle();
      setClient(c.data);
      if (c.data) {
        const [a, p] = await Promise.all([
          supabase.from("appointments").select("*").eq("client_id", c.data.id).order("appointment_date", { ascending: false }),
          supabase.from("diet_plans").select("*").eq("client_id", c.data.id).order("created_at", { ascending: false }),
        ]);
        setAppointments(a.data ?? []); setPlans(p.data ?? []);
      }
    })();
  }, [user]);

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-background px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link to="/" className="font-semibold">← Siteye dön</Link>
          <Button variant="outline" size="sm" onClick={() => { signOut(); nav({ to: "/" }); }}><LogOut className="mr-2 h-4 w-4" /> Çıkış</Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10"><UserIcon className="h-6 w-6 text-brand" /></div>
          <div><h1 className="text-2xl font-bold">Hoş geldiniz</h1><p className="text-sm text-muted-foreground">{user.email}</p></div>
        </div>

        {!client && (
          <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            Diyetisyeniniz sizi sisteme henüz eklemedi. İlk randevudan sonra burada bilgilerinizi göreceksiniz.
          </div>
        )}

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Calendar className="h-5 w-5 text-brand" /> Randevularım</h2>
          {appointments.length > 0 ? (
            <ul className="mt-3 divide-y divide-border">
              {appointments.map((a) => (
                <li key={a.id} className="py-3 text-sm">
                  <p className="font-medium">{a.appointment_date} · {a.start_time}</p>
                  <p className="text-xs text-muted-foreground">{a.type === "online" ? "Online" : "Yüz yüze"} · {a.status}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-muted-foreground">Randevu yok.</p>}
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-brand" /> Diyet Planlarım</h2>
          {plans.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {plans.map((p) => (
                <li key={p.id} className="rounded-lg border border-border p-3">
                  <p className="font-medium">{p.title}</p>
                  <p className="text-xs text-muted-foreground">{p.daily_calorie_target} kcal/gün</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-muted-foreground">Henüz plan yok.</p>}
        </section>
      </main>
    </div>
  );
}
