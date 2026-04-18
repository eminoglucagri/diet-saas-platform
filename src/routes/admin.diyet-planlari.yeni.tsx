import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Sparkles, AlertTriangle, ShieldCheck, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/diyet-planlari/yeni")({
  validateSearch: (s: Record<string, unknown>) => ({ clientId: (s.clientId as string) ?? "", methodCode: (s.methodCode as string) ?? "" }),
  component: NewPlanWizard,
});

type Client = {
  id: string;
  full_name: string;
  goal: string | null;
  allergies: string[] | null;
  health_conditions: string[] | null;
  dietary_preferences: string[] | null;
  height_cm: number | null;
  gender: string | null;
  birth_date: string | null;
  activity_level: string | null;
  medications: string | null;
};

type Method = {
  id: string;
  code: string;
  name: string;
  short_description: string | null;
  category: string;
  evidence_level: string | null;
  default_macros: { carbs_pct?: number; protein_pct?: number; fat_pct?: number } | null;
  restrictions: { avoid?: string[]; limit?: string[]; encourage?: string[] } | null;
  meal_pattern: { meals_per_day?: number; snacks?: number; notes?: string } | null;
  contraindications: string[] | null;
  phases: string[] | null;
  medical_review_required: boolean;
};

type Suitability = { code: string; score: number; warnings: string[]; reason: string };

const CATEGORY_LABEL: Record<string, string> = {
  general: "Genel sağlık",
  weight: "Kilo yönetimi",
  medical: "Tıbbi",
};

function NewPlanWizard() {
  const { clientId: presetId, methodCode: presetMethod } = Route.useSearch();
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [clients, setClients] = useState<Client[]>([]);
  const [methods, setMethods] = useState<Method[]>([]);
  const [clientId, setClientId] = useState(presetId);
  const [methodCode, setMethodCode] = useState<string>(presetMethod);
  const [phase, setPhase] = useState<string>("");
  const [calories, setCalories] = useState("1800");
  const [extraNotes, setExtraNotes] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [deactivatePrev, setDeactivatePrev] = useState(true);
  const [busy, setBusy] = useState(false);
  const [suitabilities, setSuitabilities] = useState<Suitability[]>([]);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from("clients").select("id,full_name,goal,allergies,health_conditions,dietary_preferences,height_cm,gender,birth_date,activity_level,medications").order("full_name"),
      supabase.from("diet_methods").select("*").eq("is_active", true).order("display_order"),
    ]).then(([cs, ms]) => {
      setClients((cs.data ?? []) as Client[]);
      setMethods((ms.data ?? []) as Method[]);
    });
  }, []);

  const client = useMemo(() => clients.find((c) => c.id === clientId), [clients, clientId]);
  const method = useMemo(() => methods.find((m) => m.code === methodCode), [methods, methodCode]);

  async function evaluateSuitability() {
    if (!clientId) return;
    setEvaluating(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-method-suitability", {
        body: { client_id: clientId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setSuitabilities((data?.evaluations ?? []) as Suitability[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Hata";
      toast.error(msg);
    }
    setEvaluating(false);
  }

  function getScore(code: string): Suitability | undefined {
    return suitabilities.find((s) => s.code === code);
  }

  async function generate() {
    if (!client || !method) { toast.error("Eksik bilgi"); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-diet-plan", {
        body: {
          client,
          daily_calories: Number(calories),
          notes: extraNotes,
          method_code: method.code,
          method_customizations: { notes: customNotes },
          phase: phase || null,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.plan) throw new Error("Plan üretilemedi");

      const v = data.validation;
      if (v && !v.ok) {
        toast.warning(`Plan ${v.attempts} denemede tam uyum sağlanamadı. Manuel kontrol önerilir.`, {
          description: v.issues?.slice(0, 2).join(" • "),
        });
      } else if (v?.attempts > 1) {
        toast.info(`Plan ${v.attempts}. denemede metod kurallarına uygun şekilde üretildi.`);
      }

      // Validation sonucunu plan_data içine göm — uyum rozeti için
      const planWithValidation = { ...data.plan, validation: v ?? null };

      // Önceki aktif planı pasifleştir
      if (deactivatePrev) {
        await supabase.from("diet_plans").update({ is_active: false }).eq("client_id", clientId).eq("is_active", true);
      }

      const toInt = (v: unknown): number | null => {
        const n = typeof v === "number" ? v : Number(v);
        return Number.isFinite(n) ? Math.round(n) : null;
      };
      const ins = await supabase.from("diet_plans").insert({
        client_id: clientId,
        title: data.plan.title ?? `${method.name} Planı`,
        description: data.plan.description ?? null,
        daily_calorie_target: toInt(calories),
        protein_g: toInt(data.plan.protein_g),
        carbs_g: toInt(data.plan.carbs_g),
        fat_g: toInt(data.plan.fat_g),
        plan_data: planWithValidation,
        ai_generated: true,
        is_active: true,
        method_id: method.id,
        method_customizations: { notes: customNotes },
        phase: phase || null,
        medical_review_required: method.medical_review_required,
      }).select().single();
      if (ins.error) throw ins.error;
      toast.success("Plan oluşturuldu");
      // Danışan profilinden geldiyse oraya geri dön
      if (presetId) {
        nav({ to: "/admin/danisanlar/$id", params: { id: presetId } });
      } else {
        nav({ to: "/admin/diyet-planlari/$id", params: { id: ins.data.id } });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Hata";
      toast.error(msg);
    }
    setBusy(false);
  }

  // Adım 2'ye geçerken metod varsayılan kalorisini sıfırlama, mevcut değer korunsun.

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/admin/diyet-planlari" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Planlara dön
      </Link>

      <div>
        <h1 className="text-2xl font-bold">AI Diyet Planı Sihirbazı</h1>
        <p className="text-sm text-muted-foreground">Bilimsel bir metod seç, danışana özelleştir, AI plan üretsin.</p>
      </div>

      {/* Stepper */}
      <ol className="flex items-center gap-2 text-xs">
        {[1, 2, 3].map((n) => (
          <li key={n} className="flex items-center gap-2">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full font-semibold ${step >= n ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>{n}</span>
            <span className={step >= n ? "font-medium" : "text-muted-foreground"}>
              {n === 1 ? "Metod" : n === 2 ? "Özelleştir" : "Üret"}
            </span>
            {n < 3 && <span className="mx-1 h-px w-8 bg-border" />}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div>
            <Label>Danışan *</Label>
            <select
              value={clientId}
              onChange={(e) => { setClientId(e.target.value); setSuitabilities([]); setMethodCode(""); }}
              required
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Seçin...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.goal ? ` — ${c.goal}` : ""}</option>)}
            </select>
          </div>

          {client && (
            <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1">
              <p><span className="font-medium">Hedef:</span> {client.goal ?? "—"} · <span className="font-medium">Aktivite:</span> {client.activity_level ?? "—"}</p>
              <p><span className="font-medium">Sağlık durumları:</span> {client.health_conditions?.join(", ") || "—"}</p>
              <p><span className="font-medium">Alerjiler:</span> {client.allergies?.join(", ") || "—"}</p>
              <p><span className="font-medium">Tercihler:</span> {client.dietary_preferences?.join(", ") || "—"}</p>
              {client.medications && <p><span className="font-medium">İlaçlar:</span> {client.medications}</p>}
            </div>
          )}

          {client && (
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Metod kataloğu</p>
              <Button size="sm" variant="outline" onClick={evaluateSuitability} disabled={evaluating}>
                {evaluating ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Sparkles className="mr-1 h-3 w-3" />}
                AI ile uygunluk değerlendir
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {methods.map((m) => {
              const s = getScore(m.code);
              const selected = methodCode === m.code;
              return (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setMethodCode(m.code)}
                  className={`text-left rounded-lg border p-4 transition ${selected ? "border-brand ring-2 ring-brand/30 bg-brand/5" : "border-border hover:border-brand/50"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{m.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{m.short_description}</p>
                    </div>
                    {selected && <Check className="h-4 w-4 text-brand shrink-0" />}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">{CATEGORY_LABEL[m.category] ?? m.category}</Badge>
                    {m.evidence_level && <Badge variant="outline" className="text-[10px]">Kanıt {m.evidence_level}</Badge>}
                    {m.medical_review_required && <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 text-[10px]"><AlertTriangle className="mr-0.5 h-2.5 w-2.5" /> Tıbbi takip</Badge>}
                    {s && (
                      <Badge className={`text-[10px] ${s.score >= 75 ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15" : s.score >= 50 ? "bg-amber-500/15 text-amber-700 hover:bg-amber-500/15" : "bg-red-500/15 text-red-700 hover:bg-red-500/15"}`}>
                        <ShieldCheck className="mr-0.5 h-2.5 w-2.5" /> {s.score}/100
                      </Badge>
                    )}
                  </div>
                  {s?.warnings && s.warnings.length > 0 && (
                    <p className="mt-2 text-[11px] text-amber-700"><AlertTriangle className="mr-1 inline h-3 w-3" />{s.warnings.join(" · ")}</p>
                  )}
                  {s?.reason && <p className="mt-1.5 text-[11px] text-muted-foreground italic">{s.reason}</p>}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setStep(2)} disabled={!clientId || !methodCode} className="bg-brand text-brand-foreground hover:bg-brand/90">
              Devam <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 2 && method && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div>
            <p className="text-xs text-muted-foreground">Seçilen metod</p>
            <p className="font-semibold">{method.name}</p>
            {method.medical_review_required && (
              <p className="mt-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-800">
                <AlertTriangle className="mr-1 inline h-3 w-3" />
                Bu metod tıbbi takip gerektirir. Doktor onayı önerilir.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Label>Günlük kalori hedefi</Label>
              <Input type="number" value={calories} onChange={(e) => setCalories(e.target.value)} required />
            </div>
            {method.phases && method.phases.length > 0 && (
              <div>
                <Label>Aktif faz</Label>
                <select value={phase} onChange={(e) => setPhase(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Seçin...</option>
                  {method.phases.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/40 p-3 text-center text-xs">
            <div><p className="font-semibold text-base">%{method.default_macros?.carbs_pct ?? "?"}</p><p className="text-muted-foreground">Karb</p></div>
            <div><p className="font-semibold text-base">%{method.default_macros?.protein_pct ?? "?"}</p><p className="text-muted-foreground">Protein</p></div>
            <div><p className="font-semibold text-base">%{method.default_macros?.fat_pct ?? "?"}</p><p className="text-muted-foreground">Yağ</p></div>
          </div>

          {method.restrictions?.avoid && method.restrictions.avoid.length > 0 && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs">
              <p className="font-semibold text-red-700">Yasak yiyecekler</p>
              <p className="mt-1 text-muted-foreground">{method.restrictions.avoid.join(", ")}</p>
            </div>
          )}
          {method.restrictions?.limit && method.restrictions.limit.length > 0 && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
              <p className="font-semibold text-amber-700">Sınırlı</p>
              <p className="mt-1 text-muted-foreground">{method.restrictions.limit.join(", ")}</p>
            </div>
          )}

          <div>
            <Label>Bu danışana özel notlar (AI'ya iletilecek)</Label>
            <Textarea value={customNotes} onChange={(e) => setCustomNotes(e.target.value)} placeholder="Örn: Akşam 19:00'dan sonra yemek yok. Haftada 2 gün hayvansal protein olmasın." rows={3} />
          </div>

          <div>
            <Label>Genel ek notlar</Label>
            <Input value={extraNotes} onChange={(e) => setExtraNotes(e.target.value)} placeholder="Vejetaryen, glütensiz vb." />
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="mr-1 h-4 w-4" /> Geri</Button>
            <Button onClick={() => setStep(3)} className="bg-brand text-brand-foreground hover:bg-brand/90">
              Devam <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 3 && method && client && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h3 className="font-semibold">Özet</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Danışan</dt><dd>{client.full_name}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Metod</dt><dd>{method.name}{phase ? ` · ${phase}` : ""}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Günlük kalori</dt><dd>{calories} kcal</dd></div>
            <div><dt className="text-xs text-muted-foreground">Makro hedefi</dt><dd>K%{method.default_macros?.carbs_pct} P%{method.default_macros?.protein_pct} Y%{method.default_macros?.fat_pct}</dd></div>
          </dl>
          {customNotes && <div className="rounded-lg bg-muted/40 p-3 text-xs"><p className="font-medium">Özelleştirme:</p><p className="text-muted-foreground">{customNotes}</p></div>}

          <label className="flex items-start gap-2 rounded-lg border border-border p-3 text-xs">
            <input type="checkbox" checked={deactivatePrev} onChange={(e) => setDeactivatePrev(e.target.checked)} className="mt-0.5" />
            <span>
              <span className="font-medium">Mevcut aktif planı pasifleştir</span>
              <span className="block text-muted-foreground">Önerilir: aynı anda iki aktif plan kalmasın.</span>
            </span>
          </label>

          <p className="text-xs text-muted-foreground">⚠ AI tarafından üretilen plan, klinik değerlendirmenizden sonra danışanla paylaşılmalıdır. Tıbbi tavsiye yerine geçmez.</p>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)} disabled={busy}><ArrowLeft className="mr-1 h-4 w-4" /> Geri</Button>
            <Button onClick={generate} disabled={busy} className="bg-brand text-brand-foreground hover:bg-brand/90">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {busy ? "Üretiliyor..." : "Plan Üret"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
