import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, Sparkles, Droplet, Target, Award, LogOut, Plus, Minus, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/")({
  component: PanelHome,
});

type Client = { id: string; full_name: string };
type Appt = { id: string; appointment_date: string; start_time: string; type: string; status: string; meeting_link: string | null };
type Plan = { id: string; title: string; daily_calorie_target: number | null; phase: string | null; method: { name: string } | { name: string }[] | null };
type Water = { id: string; glasses: number; goal_glasses: number };
type Goal = { id: string; title: string; status: string; start_value: number | null; target_value: number | null; unit: string | null };
type UserBadge = { id: string; awarded_at: string; badges: { name: string; icon: string | null; description: string | null } };

function PanelHome() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [water, setWater] = useState<Water | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [badges, setBadges] = useState<UserBadge[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("id,full_name").eq("user_id", user.id).maybeSingle();
      if (!c.data) return;
      setClient(c.data);
      const today = new Date().toISOString().slice(0, 10);
      const [a, p, w, g, b] = await Promise.all([
        supabase.from("appointments").select("id,appointment_date,start_time,type,status,meeting_link").eq("client_id", c.data.id).gte("appointment_date", today).order("appointment_date").limit(3),
        supabase.from("diet_plans").select("id,title,daily_calorie_target,phase,method:diet_methods(name)").eq("client_id", c.data.id).eq("is_active", true).order("created_at", { ascending: false }).limit(1),
        supabase.from("water_logs").select("id,glasses,goal_glasses").eq("client_id", c.data.id).eq("log_date", today).maybeSingle(),
        supabase.from("goals").select("id,title,status,start_value,target_value,unit").eq("client_id", c.data.id).eq("status", "active").limit(3),
        supabase.from("user_badges").select("id,awarded_at,badges(name,icon,description)").eq("client_id", c.data.id).order("awarded_at", { ascending: false }).limit(4),
      ]);
      setAppts(a.data ?? []);
      setPlans((p.data ?? []) as Plan[]);
      setWater(w.data ?? null);
      setGoals(g.data ?? []);
      setBadges((b.data as any) ?? []);
    })();
  }, [user]);

  const adjustWater = async (delta: number) => {
    if (!client) return;
    const today = new Date().toISOString().slice(0, 10);
    const next = Math.max(0, (water?.glasses ?? 0) + delta);

    // Optimistic UI update
    const previous = water;
    setWater((w) =>
      w
        ? { ...w, glasses: next }
        : { id: "pending", glasses: next, goal_glasses: 8 },
    );

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const { enqueue } = await import("@/lib/outbox");
      await enqueue({
        table: "water_logs",
        op: "upsert",
        payload: { client_id: client.id, log_date: today, glasses: next },
        onConflict: "client_id,log_date",
      });
      toast.message("Çevrimdışısın — internet gelince senkronlanacak.");
      return;
    }

    if (water && water.id !== "pending") {
      const { data, error } = await supabase.from("water_logs").update({ glasses: next }).eq("id", water.id).select("id,glasses,goal_glasses").single();
      if (error) {
        setWater(previous);
        return toast.error(error.message);
      }
      setWater(data);
    } else {
      const { data, error } = await supabase.from("water_logs").insert({ client_id: client.id, log_date: today, glasses: next }).select("id,glasses,goal_glasses").single();
      if (error) {
        setWater(previous);
        return toast.error(error.message);
      }
      setWater(data);
    }
  };

  if (!user) return null;
  const waterPct = water ? Math.min(100, Math.round((water.glasses / water.goal_glasses) * 100)) : 0;

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Hoş geldiniz</p>
          <h1 className="text-xl font-bold">{client?.full_name ?? user.email}</h1>
        </div>
        <Button variant="ghost" size="icon" onClick={() => { signOut(); nav({ to: "/" }); }} aria-label="Çıkış">
          <LogOut className="h-5 w-5" />
        </Button>
      </div>

      {!client && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
          Diyetisyeniniz sizi henüz sisteme eklemedi. İlk randevudan sonra kişisel verileriniz burada görünecek.
        </div>
      )}

      {client && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold"><Droplet className="h-4 w-4 text-brand" /> Su Takibi</h2>
              <span className="text-sm text-muted-foreground">{water?.glasses ?? 0} / {water?.goal_glasses ?? 8} bardak</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${waterPct}%` }} />
            </div>
            <div className="mt-4 flex items-center justify-center gap-3">
              <Button variant="outline" size="icon" onClick={() => adjustWater(-1)} aria-label="Azalt"><Minus className="h-4 w-4" /></Button>
              <div className="flex flex-1 justify-center gap-1">
                {Array.from({ length: water?.goal_glasses ?? 8 }).map((_, i) => (
                  <Droplet key={i} className={`h-6 w-6 ${i < (water?.glasses ?? 0) ? "fill-brand text-brand" : "text-muted-foreground/40"}`} />
                ))}
              </div>
              <Button variant="outline" size="icon" onClick={() => adjustWater(1)} aria-label="Arttır"><Plus className="h-4 w-4" /></Button>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-brand" /> Aktif Planım</h2>
            {plans[0] ? (() => {
              const m = Array.isArray(plans[0].method) ? plans[0].method[0] : plans[0].method;
              return (
                <Link to="/panel/plan/$id" params={{ id: plans[0].id }} className="block rounded-xl border border-border bg-background p-4 hover:border-brand">
                  <p className="font-medium">{plans[0].title}</p>
                  {m?.name && <p className="mt-0.5 text-xs text-brand">{m.name}{plans[0].phase ? ` · Faz: ${plans[0].phase}` : ""}</p>}
                  {plans[0].daily_calorie_target && <p className="mt-1 text-xs text-muted-foreground">{plans[0].daily_calorie_target} kcal/gün</p>}
                  <p className="mt-2 text-xs text-brand">Detayları gör →</p>
                </Link>
              );
            })() : (
              <p className="text-sm text-muted-foreground">Henüz aktif plan yok.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4 text-brand" /> Hedeflerim</h2>
              <Link to="/panel/hedefler" className="text-xs text-brand hover:underline">Tümü</Link>
            </div>
            {goals.length > 0 ? (
              <ul className="space-y-2">
                {goals.map((g) => (
                  <li key={g.id} className="rounded-lg border border-border p-3 text-sm">
                    <p className="font-medium">{g.title}</p>
                    {g.target_value != null && (
                      <p className="text-xs text-muted-foreground">Hedef: {g.target_value} {g.unit ?? ""}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Hedef belirlenmemiş.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Award className="h-4 w-4 text-brand" /> Rozetlerim</h2>
            {badges.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {badges.map((b) => (
                  <div key={b.id} className="flex w-20 flex-col items-center text-center">
                    <div className="text-3xl">{b.badges.icon ?? "🏅"}</div>
                    <span className="mt-1 text-[10px] font-medium leading-tight">{b.badges.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Henüz rozet kazanmadınız. Devam edin!</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Calendar className="h-4 w-4 text-brand" /> Yaklaşan Randevular</h2>
            {appts.length > 0 ? (
              <ul className="divide-y divide-border">
                {appts.map((a) => (
                  <li key={a.id} className="py-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium">{new Date(a.appointment_date).toLocaleDateString("tr-TR")} · {a.start_time.slice(0, 5)}</p>
                        <p className="text-xs text-muted-foreground">{a.type === "online" ? "Online" : "Yüz yüze"} · {a.status}</p>
                      </div>
                      {a.status === "confirmed" && a.type === "online" && a.meeting_link && (
                        <a
                          href={a.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-3 py-1.5 text-xs font-medium text-brand-foreground hover:opacity-90"
                        >
                          <Video className="h-3.5 w-3.5" /> Katıl
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Yaklaşan randevu yok.</p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
