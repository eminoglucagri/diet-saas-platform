import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles, ShoppingCart, Loader2, ShieldCheck, AlertTriangle, BookOpen, RefreshCw, Check, X, Power, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import jsPDF from "jspdf";

export const Route = createFileRoute("/admin/diyet-planlari/$id")({
  validateSearch: (s: Record<string, unknown>) => ({ from: (s.from as string) ?? "" }),
  component: PlanDetail,
});

function PlanDetail() {
  const { id } = Route.useParams();
  const { from } = Route.useSearch();
  const nav = useNavigate();
  const [plan, setPlan] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<{ di: number; mi: number; alternative: any } | null>(null);

  async function load() {
    const { data } = await supabase
      .from("diet_plans")
      .select("*, clients(id,full_name,email), method:diet_methods(name,short_description,category)")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      const normalized = { ...data, method: Array.isArray(data.method) ? data.method[0] : data.method, clients: Array.isArray(data.clients) ? data.clients[0] : data.clients };
      setPlan(normalized);
    }
  }
  useEffect(() => { load(); }, [id]);

  async function toggleActive() {
    if (!plan) return;
    if (!plan.is_active) {
      // Aktif yaparken diğer aktif planları pasifleştir
      await supabase.from("diet_plans").update({ is_active: false }).eq("client_id", plan.client_id).eq("is_active", true);
    }
    const { error } = await supabase.from("diet_plans").update({ is_active: !plan.is_active }).eq("id", plan.id);
    if (error) { toast.error(error.message); return; }
    toast.success(plan.is_active ? "Plan pasifleştirildi" : "Plan aktifleştirildi");
    load();
  }

  async function deletePlan() {
    if (!confirm("Bu planı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.")) return;
    const { error } = await supabase.from("diet_plans").delete().eq("id", plan.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Plan silindi");
    if (plan.client_id) nav({ to: "/admin/danisanlar/$id", params: { id: plan.client_id } });
    else nav({ to: "/admin/diyet-planlari" });
  }

  async function swapMeal(di: number, mi: number) {
    const key = `${di}-${mi}`;
    setSwapping(key);
    setSwapResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-meal-swap", {
        body: { day_index: di, meal_index: mi, plan_id: plan.id, reason: "" },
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
    const next = JSON.parse(JSON.stringify(plan.plan_data));
    const day = next.days?.[swapResult.di];
    if (!day) return;
    day.meals[swapResult.mi] = {
      name: swapResult.alternative.name || day.meals[swapResult.mi].name,
      items: swapResult.alternative.items,
      calories: swapResult.alternative.calories,
    };
    const { error } = await supabase.from("diet_plans").update({ plan_data: next }).eq("id", plan.id);
    if (error) { toast.error(error.message); return; }
    setPlan({ ...plan, plan_data: next });
    setSwapResult(null);
    toast.success("Öğün güncellendi");
  }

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
      doc.setFontSize(11); doc.setTextColor(100);
      doc.text(`${plan.clients?.full_name ?? ""} - ${plan.title}`, 14, 28);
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
      doc.save(`alisveris-listesi-${plan.clients?.full_name ?? "plan"}.pdf`);
      toast.success("Alışveriş listesi indirildi");
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setBusy(false);
  }

  if (!plan) return <div className="text-sm text-muted-foreground">Yükleniyor...</div>;

  const data = plan.plan_data ?? {};
  const v = data.validation;
  const backTo = from || plan.client_id;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {backTo ? (
        <Link to={"/admin/danisanlar/$id" as string} params={{ id: backTo }} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> Danışana dön
        </Link>
      ) : (
        <Link to="/admin/diyet-planlari" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> Planlara dön
        </Link>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {plan.ai_generated && <Sparkles className="h-5 w-5 text-brand" />}
            <h1 className="text-2xl font-bold">{plan.title}</h1>
            {plan.is_active ? (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700">Aktif</span>
            ) : (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Pasif</span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {plan.clients?.full_name && (
              <Link to={"/admin/danisanlar/$id" as string} params={{ id: plan.client_id }} className="hover:text-brand hover:underline">
                {plan.clients.full_name}
              </Link>
            )}
            {plan.daily_calorie_target ? ` · ${plan.daily_calorie_target} kcal/gün` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={toggleActive} size="sm" variant="outline">
            <Power className="mr-1 h-4 w-4" /> {plan.is_active ? "Pasifleştir" : "Aktifleştir"}
          </Button>
          <Button onClick={downloadShoppingList} disabled={busy} size="sm" variant="outline">
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <ShoppingCart className="mr-1 h-4 w-4" />}
            Alışveriş PDF
          </Button>
          <Button onClick={deletePlan} size="sm" variant="outline" className="text-destructive hover:bg-destructive/10">
            <Trash2 className="mr-1 h-4 w-4" /> Sil
          </Button>
        </div>
      </div>

      {/* Metod & faz */}
      <div className="flex flex-wrap gap-2">
        {plan.method && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
            <BookOpen className="h-3 w-3" /> {plan.method.name}
          </span>
        )}
        {plan.phase && (
          <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">Faz: {plan.phase}</span>
        )}
      </div>

      {plan.medical_review_required && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p>Bu plan tıbbi takip gerektirir. Doktor onayı önerilir.</p>
        </div>
      )}

      {v && (
        <div className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${v.ok ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-800" : "border-amber-500/30 bg-amber-500/5 text-amber-800"}`}>
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">
              Metod uyum skoru: {v.ok ? "Tam uyumlu ✓" : "Kısmi uyum"}
              {v.attempts > 1 && <span className="ml-1 opacity-70">({v.attempts} denemede)</span>}
            </p>
            {!v.ok && v.issues?.length > 0 && (
              <p className="mt-1 opacity-80">{v.issues.slice(0, 3).join(" • ")}</p>
            )}
          </div>
        </div>
      )}

      {plan.description && <p className="rounded-xl border border-border bg-card p-4 text-sm">{plan.description}</p>}

      {data.days && Array.isArray(data.days) && (
        <div className="space-y-4">
          {data.days.map((day: any, i: number) => (
            <div key={i} className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-semibold">{day.name ?? day.day ?? `Gün ${i + 1}`}</h3>
              {day.total_calories && <p className="text-xs text-muted-foreground">~{day.total_calories} kcal</p>}
              <div className="mt-3 space-y-3">
                {(day.meals ?? []).map((m: any, j: number) => {
                  const key = `${i}-${j}`;
                  const isSwapping = swapping === key;
                  const showAlt = swapResult && swapResult.di === i && swapResult.mi === j;
                  return (
                    <div key={j} className="rounded-lg bg-muted/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{m.name}</p>
                        <div className="flex items-center gap-2">
                          {m.calories && <span className="text-xs text-muted-foreground">{m.calories} kcal</span>}
                          <button onClick={() => swapMeal(i, j)} disabled={isSwapping}
                            title="Bu öğünü AI ile değiştir"
                            className="text-muted-foreground hover:text-brand disabled:opacity-50">
                            {isSwapping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                      {m.items && (
                        <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
                          {m.items.map((it: string, k: number) => <li key={k}>{it}</li>)}
                        </ul>
                      )}
                      {showAlt && (
                        <div className="mt-3 rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
                          <p className="mb-1 text-xs font-semibold text-brand">AI ÖNERİSİ</p>
                          <p className="font-medium">{swapResult.alternative.name}{swapResult.alternative.calories ? ` · ${swapResult.alternative.calories} kcal` : ""}</p>
                          <ul className="ml-5 mt-1 list-disc text-sm">
                            {swapResult.alternative.items?.map((it: string, k: number) => <li key={k}>{it}</li>)}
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
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.tips && Array.isArray(data.tips) && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="font-semibold">İpuçları</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {data.tips.map((t: string, i: number) => <li key={i}>{t}</li>)}
          </ul>
        </div>
      )}

      {data.disclaimer && (
        <p className="text-center text-[11px] text-muted-foreground">{data.disclaimer}</p>
      )}
    </div>
  );
}
