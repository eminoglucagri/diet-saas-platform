import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Utensils, ShoppingCart, Loader2, RefreshCw, Check, X, BookOpen, AlertTriangle, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import jsPDF from "jspdf";

export const Route = createFileRoute("/panel/plan/$id")({
  component: PlanDetail,
});

type Meal = { name: string; items: string[]; calories?: number };
type Day = { day: string; meals: Meal[] };
type Validation = { ok: boolean; attempts: number; issues: string[] };
type PlanData = { title?: string; description?: string; days?: Day[]; tips?: string[]; disclaimer?: string; validation?: Validation | null };
type Plan = {
  id: string;
  title: string;
  description: string | null;
  daily_calorie_target: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  plan_data: PlanData;
  phase: string | null;
  medical_review_required: boolean;
  method: { name: string; short_description: string | null; medical_review_required: boolean } | null;
};

function PlanDetail() {
  const { id } = Route.useParams();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<{
    di: number;
    mi: number;
    alternative: { name: string; items: string[]; calories?: number; rationale?: string };
  } | null>(null);

  async function swapMeal(di: number, mi: number) {
    const key = `${di}-${mi}`;
    setSwapping(key);
    setSwapResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-meal-swap", {
        body: { day_index: di, meal_index: mi, reason: "" },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.alternative) throw new Error("Alternatif üretilemedi");
      setSwapResult({ di, mi, alternative: data.alternative });
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setSwapping(null);
  }

  async function applySwap() {
    if (!swapResult || !plan) return;
    const next = JSON.parse(JSON.stringify(plan.plan_data)) as PlanData;
    const day = next.days?.[swapResult.di];
    if (!day) return;
    day.meals[swapResult.mi] = {
      name: swapResult.alternative.name || day.meals[swapResult.mi].name,
      items: swapResult.alternative.items,
      calories: swapResult.alternative.calories,
    };
    const { error } = await supabase
      .from("diet_plans")
      .update({ plan_data: next as never })
      .eq("id", plan.id);
    if (error) { toast.error(error.message); return; }
    setPlan({ ...plan, plan_data: next });
    setSwapResult(null);
    toast.success("Öğün güncellendi");
  }

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("diet_plans")
        .select("id,title,description,daily_calorie_target,protein_g,carbs_g,fat_g,plan_data,phase,medical_review_required,method:diet_methods(name,short_description,medical_review_required)")
        .eq("id", id)
        .maybeSingle();
      if (data) {
        const normalized = { ...data, method: Array.isArray(data.method) ? data.method[0] : data.method } as Plan;
        setPlan(normalized);
      }
      setLoading(false);
    })();
  }, [id]);

  async function downloadShoppingList() {
    if (!plan?.plan_data) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-shopping-list", {
        body: { plan_data: plan.plan_data },
      });
      if (error) throw error;
      if (!data?.categories) throw new Error("Liste üretilemedi");
      const doc = new jsPDF();
      doc.setFont("helvetica");
      doc.setFontSize(18);
      doc.text("Haftalik Alisveris Listesi", 14, 20);
      doc.setFontSize(11);
      doc.setTextColor(100);
      doc.text(plan.title, 14, 28);
      doc.setTextColor(0);
      let y = 40;
      const norm = (s: string) => s.replace(/[şŞ]/g, "s").replace(/[ıİ]/g, "i").replace(/[ğĞ]/g, "g").replace(/[üÜ]/g, "u").replace(/[öÖ]/g, "o").replace(/[çÇ]/g, "c");
      for (const cat of data.categories as { name: string; items: { name: string; quantity: string }[] }[]) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFontSize(13); doc.setFont("helvetica", "bold");
        doc.text(norm(cat.name), 14, y); y += 7;
        doc.setFontSize(10); doc.setFont("helvetica", "normal");
        for (const it of cat.items) {
          if (y > 280) { doc.addPage(); y = 20; }
          doc.text(norm(`[ ] ${it.name} - ${it.quantity}`), 18, y); y += 6;
        }
        y += 4;
      }
      doc.save(`alisveris-listesi.pdf`);
      toast.success("İndirildi");
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setBusy(false);
  }

  if (loading) return <main className="mx-auto max-w-md px-4 pt-6 text-sm text-muted-foreground">Yükleniyor...</main>;
  if (!plan) return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <Link to="/panel/plan" className="inline-flex items-center text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" /> Geri</Link>
      <p className="mt-4 text-sm text-muted-foreground">Plan bulunamadı.</p>
    </main>
  );

  const days = plan.plan_data?.days ?? [];

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <Link to="/panel/plan" className="mb-3 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Tüm planlar</Link>
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-xl font-bold">{plan.title}</h1>
        <Button onClick={downloadShoppingList} disabled={busy} size="sm" variant="outline" className="shrink-0">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
        </Button>
      </div>
      {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}

      {plan.method && (
        <Link to="/panel/plan/$id/metod" params={{ id: plan.id }} className="mt-3 flex items-center justify-between rounded-xl border border-brand/30 bg-brand/5 p-3 hover:bg-brand/10">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-brand" />
            <div>
              <p className="text-sm font-medium">{plan.method.name}</p>
              {plan.phase && <p className="text-[11px] text-muted-foreground">Faz: {plan.phase}</p>}
            </div>
          </div>
          <span className="text-[11px] text-brand">Bu diyet nedir?</span>
        </Link>
      )}

      {plan.medical_review_required && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p>Bu plan tıbbi takip gerektirir. Lütfen düzenli olarak doktorunuzla görüşün.</p>
        </div>
      )}

      {plan.plan_data?.validation && plan.method && (() => {
        const v = plan.plan_data.validation!;
        const ok = v.ok;
        return (
          <div className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${ok ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-800" : "border-amber-500/30 bg-amber-500/5 text-amber-800"}`}>
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">
                Metod uyum skoru: {ok ? "Tam uyumlu ✓" : "Kısmi uyum"}
                {v.attempts > 1 && <span className="ml-1 opacity-70">({v.attempts} denemede)</span>}
              </p>
              {!ok && v.issues?.length > 0 && (
                <p className="mt-1 opacity-80">{v.issues.slice(0, 2).join(" • ")}</p>
              )}
            </div>
          </div>
        );
      })()}

      <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-border bg-card p-3 text-center text-xs">
        <div><p className="font-semibold">{plan.daily_calorie_target ?? "-"}</p><p className="text-muted-foreground">kcal</p></div>
        <div><p className="font-semibold">{plan.protein_g ?? "-"}</p><p className="text-muted-foreground">protein</p></div>
        <div><p className="font-semibold">{plan.carbs_g ?? "-"}</p><p className="text-muted-foreground">karb</p></div>
        <div><p className="font-semibold">{plan.fat_g ?? "-"}</p><p className="text-muted-foreground">yağ</p></div>
      </div>

      <div className="mt-5 space-y-4">
        {days.map((d, i) => (
          <section key={i} className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 font-semibold text-brand">{d.day}</h2>
            <ul className="space-y-3">
              {d.meals.map((m, j) => {
                const key = `${i}-${j}`;
                const isSwapping = swapping === key;
                const showAlt = swapResult && swapResult.di === i && swapResult.mi === j;
                return (
                  <li key={j} className="rounded-xl bg-muted/40 p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-medium"><Utensils className="h-3.5 w-3.5 text-brand" /> {m.name}</p>
                      <div className="flex items-center gap-2">
                        {m.calories != null && <span className="text-xs text-muted-foreground">{m.calories} kcal</span>}
                        <button
                          onClick={() => swapMeal(i, j)}
                          disabled={isSwapping}
                          title="Bu öğünü değiştir"
                          className="text-muted-foreground hover:text-brand disabled:opacity-50"
                        >
                          {isSwapping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <ul className="ml-5 list-disc space-y-0.5 text-sm">
                      {m.items.map((it, k) => <li key={k}>{it}</li>)}
                    </ul>
                    {showAlt && (
                      <div className="mt-3 rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
                        <p className="mb-1 text-xs font-semibold text-brand">AI ÖNERİSİ</p>
                        <p className="font-medium">{swapResult.alternative.name}{swapResult.alternative.calories ? ` · ${swapResult.alternative.calories} kcal` : ""}</p>
                        <ul className="ml-5 mt-1 list-disc text-sm">
                          {swapResult.alternative.items.map((it, k) => <li key={k}>{it}</li>)}
                        </ul>
                        {swapResult.alternative.rationale && (
                          <p className="mt-2 text-xs text-muted-foreground">{swapResult.alternative.rationale}</p>
                        )}
                        <div className="mt-3 flex gap-2">
                          <Button size="sm" onClick={applySwap} className="bg-brand text-brand-foreground hover:bg-brand/90">
                            <Check className="mr-1 h-3 w-3" /> Uygula
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setSwapResult(null)}>
                            <X className="mr-1 h-3 w-3" /> Vazgeç
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {plan.plan_data?.tips && plan.plan_data.tips.length > 0 && (
        <section className="mt-4 rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 font-semibold">İpuçları</h2>
          <ul className="ml-5 list-disc space-y-1 text-sm text-muted-foreground">
            {plan.plan_data.tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </section>
      )}

      {plan.plan_data?.disclaimer && (
        <p className="mt-4 text-center text-[11px] text-muted-foreground">{plan.plan_data.disclaimer}</p>
      )}
    </main>
  );
}
