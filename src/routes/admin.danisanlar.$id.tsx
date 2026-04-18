import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus, Trash2, Loader2, Sparkles, AlertTriangle, ClipboardList, ShieldCheck, ChevronRight } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Tooltip } from "recharts";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { EngagementHeatmap } from "@/components/admin/EngagementHeatmap";
import { SilentClientBanner } from "@/components/admin/SilentClientBanner";
import { PlanStatusControl } from "@/components/admin/PlanStatusControl";
import { getEngagementSeries } from "@/server/adaptive.functions";

export const Route = createFileRoute("/admin/danisanlar/$id")({
  component: ClientDetail,
});

function ClientDetail() {
  const { id } = Route.useParams();
  const [client, setClient] = useState<any>(null);
  const [measurements, setMeasurements] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [silentStreak, setSilentStreak] = useState<number>(0);
  const [newMeas, setNewMeas] = useState({ weight_kg: "", body_fat_pct: "", waist_cm: "", hip_cm: "" });
  const [newNote, setNewNote] = useState("");
  const fetchEngagement = useServerFn(getEngagementSeries);

  const load = useCallback(async () => {
    const [c, m, n, p] = await Promise.all([
      supabase.from("clients").select("*").eq("id", id).single(),
      supabase.from("measurements").select("*").eq("client_id", id).order("measured_at"),
      supabase.from("session_notes").select("*").eq("client_id", id).order("session_date", { ascending: false }),
      supabase.from("diet_plans").select("id,title,status,daily_calorie_target,is_active,ai_generated,phase,created_at,plan_data,medical_review_required,method:diet_methods(name,category)").eq("client_id", id).order("created_at", { ascending: false }),
    ]);
    setClient(c.data); setMeasurements(m.data ?? []); setNotes(n.data ?? []); setPlans(p.data ?? []);
  }, [id]);

  const loadEngagement = useCallback(async () => {
    try {
      const res = await fetchEngagement({ data: { clientId: id, days: 30 } });
      setSilentStreak(res.stats.silent_streak);
    } catch {
      // silent fail; heatmap component will show its own error
    }
  }, [fetchEngagement, id]);

  useEffect(() => { load(); loadEngagement(); }, [load, loadEngagement]);

  async function addMeasurement(e: React.FormEvent) {
    e.preventDefault();
    const payload: any = { client_id: id };
    if (newMeas.weight_kg) payload.weight_kg = Number(newMeas.weight_kg);
    if (newMeas.body_fat_pct) payload.body_fat_pct = Number(newMeas.body_fat_pct);
    if (newMeas.waist_cm) payload.waist_cm = Number(newMeas.waist_cm);
    if (newMeas.hip_cm) payload.hip_cm = Number(newMeas.hip_cm);
    if (client?.height_cm && payload.weight_kg) {
      const h = client.height_cm / 100;
      payload.bmi = +(payload.weight_kg / (h * h)).toFixed(2);
    }
    const { error } = await supabase.from("measurements").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Ölçüm eklendi");
    setNewMeas({ weight_kg: "", body_fat_pct: "", waist_cm: "", hip_cm: "" });
    load();
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNote.trim()) return;
    const { error } = await supabase.from("session_notes").insert({ client_id: id, content: newNote });
    if (error) { toast.error(error.message); return; }
    setNewNote(""); load();
  }

  async function deleteNote(nid: string) {
    await supabase.from("session_notes").delete().eq("id", nid);
    load();
  }

  if (!client) return <div className="text-sm text-muted-foreground">Yükleniyor...</div>;

  return (
    <div className="space-y-6">
      <Link to="/admin/danisanlar" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Danışanlara dön
      </Link>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{client.full_name}</h1>
          <p className="text-sm text-muted-foreground">{client.email} · {client.phone}</p>
        </div>
        <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to={"/admin/diyet-planlari/yeni" as string} search={{ clientId: id } as any}>AI Plan Üret</Link>
        </Button>
      </div>

      <SilentClientBanner silentStreak={silentStreak} phone={client.phone} />

      <div className="grid gap-4 md:grid-cols-3">
        <Info label="Hedef" value={client.goal ?? "—"} />
        <Info label="Boy" value={client.height_cm ? `${client.height_cm} cm` : "—"} />
        <Info label="Doğum" value={client.birth_date ?? "—"} />
      </div>

      <EngagementHeatmap clientId={id} />

      <MethodSuitabilityWidget clientId={id} />

      <section className="rounded-xl border border-border bg-card p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><ClipboardList className="h-5 w-5 text-brand" /> Diyet Planları</h2>
          <span className="text-xs text-muted-foreground">{plans.length} plan</span>
        </div>
        {plans.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Bu danışan için henüz plan üretilmemiş.
            <div className="mt-3">
              <Button asChild size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90">
                <Link to={"/admin/diyet-planlari/yeni" as string} search={{ clientId: id } as any}>
                  <Sparkles className="mr-1 h-3.5 w-3.5" /> İlk Planı Üret
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <ul className="space-y-2">
            {plans.map((p: any) => {
              const v = p.plan_data?.validation;
              const methodName = Array.isArray(p.method) ? p.method[0]?.name : p.method?.name;
              return (
                <li key={p.id} className="rounded-lg border border-border hover:border-brand/50">
                  <Link to={"/admin/diyet-planlari/$id" as string} params={{ id: p.id }} search={{ from: id } as any}
                    className="flex items-center justify-between p-3 hover:bg-muted/30">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.ai_generated && <Sparkles className="h-3.5 w-3.5 text-brand" />}
                        <p className="truncate font-medium">{p.title}</p>
                        <PlanStatusBadge status={p.status} />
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
                      <p className="mt-1 text-xs text-muted-foreground">
                        {methodName ? `${methodName} · ` : ""}
                        {p.daily_calorie_target ? `${p.daily_calorie_target} kcal · ` : ""}
                        {p.phase ? `Faz: ${p.phase} · ` : ""}
                        {new Date(p.created_at).toLocaleDateString("tr-TR")}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                  {p.status !== "archived" && (
                    <div className="border-t border-border bg-muted/20 px-3 py-2">
                      <PlanStatusControl
                        planId={p.id}
                        currentStatus={(p.status ?? "active") as "active" | "paused" | "archived"}
                        planTitle={p.title}
                        onChanged={() => load()}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Ölçüm geçmişi</h2>
        {measurements.length > 0 ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="measured_at" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                <Line type="monotone" dataKey="weight_kg" name="Kilo" stroke="var(--brand)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Henüz ölçüm yok.</p>
        )}
        <form onSubmit={addMeasurement} className="mt-6 grid gap-3 md:grid-cols-5">
          <div><Label>Kilo</Label><Input type="number" step="0.1" value={newMeas.weight_kg} onChange={(e) => setNewMeas({ ...newMeas, weight_kg: e.target.value })} /></div>
          <div><Label>Yağ %</Label><Input type="number" step="0.1" value={newMeas.body_fat_pct} onChange={(e) => setNewMeas({ ...newMeas, body_fat_pct: e.target.value })} /></div>
          <div><Label>Bel</Label><Input type="number" step="0.1" value={newMeas.waist_cm} onChange={(e) => setNewMeas({ ...newMeas, waist_cm: e.target.value })} /></div>
          <div><Label>Kalça</Label><Input type="number" step="0.1" value={newMeas.hip_cm} onChange={(e) => setNewMeas({ ...newMeas, hip_cm: e.target.value })} /></div>
          <div className="flex items-end"><Button type="submit" className="w-full"><Plus className="mr-1 h-4 w-4" /> Ekle</Button></div>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Seans notları</h2>
        <form onSubmit={addNote} className="mt-3 flex flex-col gap-2">
          <Textarea rows={3} value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Not..." />
          <Button type="submit" className="self-end">Not Ekle</Button>
        </form>
        <ul className="mt-4 space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">{n.session_date}</p>
                  <p className="mt-1 text-sm">{n.content}</p>
                </div>
                <button onClick={() => deleteNote(n.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PlanStatusBadge({ status }: { status?: string | null }) {
  const s = status ?? "active";
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "Aktif", cls: "bg-emerald-500/15 text-emerald-700" },
    paused: { label: "Duraklatıldı", cls: "bg-amber-500/15 text-amber-700" },
    archived: { label: "Arşiv", cls: "bg-muted text-muted-foreground" },
  };
  const v = map[s] ?? map.active;
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${v.cls}`}>{v.label}</span>;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}

type Evaluation = { code: string; score: number; warnings: string[]; reason: string };

function MethodSuitabilityWidget({ clientId }: { clientId: string }) {
  const [loading, setLoading] = useState(false);
  const [evaluations, setEvaluations] = useState<Evaluation[] | null>(null);
  const [topRec, setTopRec] = useState<string | null>(null);
  const [methodNames, setMethodNames] = useState<Record<string, string>>({});

  async function analyze() {
    setLoading(true);
    try {
      const { data: methods } = await supabase.from("diet_methods").select("code,name").eq("is_active", true);
      const map: Record<string, string> = {};
      (methods ?? []).forEach((m) => { map[m.code] = m.name; });
      setMethodNames(map);

      const { data, error } = await supabase.functions.invoke("ai-method-suitability", {
        body: { client_id: clientId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setEvaluations((data.evaluations ?? []).sort((a: Evaluation, b: Evaluation) => b.score - a.score));
      setTopRec(data.top_recommendation ?? null);
    } catch (e: any) {
      toast.error(e.message ?? "Analiz başarısız");
    }
    setLoading(false);
  }

  const top3 = evaluations?.slice(0, 3) ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand" />
          <h2 className="text-lg font-semibold">AI Metod Önerisi</h2>
        </div>
        <Button onClick={analyze} disabled={loading} size="sm" variant="outline">
          {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
          {evaluations ? "Yeniden Analiz" : "Analiz Et"}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Danışan profilini analiz ederek en uygun bilimsel diyet metodlarını skorlar.</p>

      {!evaluations && !loading && (
        <p className="mt-4 text-sm text-muted-foreground">Analiz başlatmak için butona tıklayın.</p>
      )}

      {top3.length > 0 && (
        <ol className="mt-4 space-y-3">
          {top3.map((ev, i) => {
            const name = methodNames[ev.code] ?? ev.code;
            const isTop = ev.code === topRec;
            return (
              <li key={ev.code} className={`rounded-lg border p-3 ${isTop ? "border-brand bg-brand/5" : "border-border"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-muted-foreground">#{i + 1}</span>
                      <p className="font-semibold">{name}</p>
                      {isTop && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-medium text-brand-foreground">EN UYGUN</span>}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{ev.reason}</p>
                    {ev.warnings && ev.warnings.length > 0 && (
                      <div className="mt-2 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-500">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <p>{ev.warnings.join(", ")}</p>
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl font-bold text-brand">{ev.score}</p>
                    <p className="text-[10px] text-muted-foreground">/100</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {evaluations && evaluations.length > 0 && (
        <Button asChild size="sm" className="mt-4 bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to={"/admin/diyet-planlari/yeni" as string} search={{ clientId, methodCode: topRec ?? top3[0]?.code } as any}>
            En Uygun Metodla Plan Oluştur
          </Link>
        </Button>
      )}
    </section>
  );
}
