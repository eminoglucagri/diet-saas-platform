import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles, ShoppingCart, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import jsPDF from "jspdf";

export const Route = createFileRoute("/admin/diyet-planlari/$id")({
  component: PlanDetail,
});

function PlanDetail() {
  const { id } = Route.useParams();
  const [plan, setPlan] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from("diet_plans").select("*, clients(full_name,email)").eq("id", id).single().then(({ data }) => setPlan(data));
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
      doc.text(`${plan.clients?.full_name ?? ""} - ${plan.title}`, 14, 28);
      doc.setTextColor(0);

      let y = 40;
      for (const cat of data.categories as { name: string; items: { name: string; quantity: string }[] }[]) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.text(cat.name, 14, y);
        y += 7;
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        for (const it of cat.items) {
          if (y > 280) { doc.addPage(); y = 20; }
          // Türkçe karakterleri ASCII'ye yakınlaştır (jsPDF default font için)
          const line = `[ ] ${it.name} - ${it.quantity}`.replace(/[şŞ]/g, "s").replace(/[ıİ]/g, "i").replace(/[ğĞ]/g, "g").replace(/[üÜ]/g, "u").replace(/[öÖ]/g, "o").replace(/[çÇ]/g, "c");
          doc.text(line, 18, y);
          y += 6;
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/admin/diyet-planlari" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Planlara dön
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {plan.ai_generated && <Sparkles className="h-5 w-5 text-brand" />}
            <h1 className="text-2xl font-bold">{plan.title}</h1>
          </div>
          <p className="text-sm text-muted-foreground">{plan.clients?.full_name} · {plan.daily_calorie_target} kcal/gün</p>
        </div>
        <Button onClick={downloadShoppingList} disabled={busy} size="sm" variant="outline">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShoppingCart className="mr-2 h-4 w-4" />}
          Alışveriş Listesi PDF
        </Button>
      </div>
      {plan.description && <p className="rounded-xl border border-border bg-card p-4 text-sm">{plan.description}</p>}

      {data.days && Array.isArray(data.days) && (
        <div className="space-y-4">
          {data.days.map((day: any, i: number) => (
            <div key={i} className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-semibold">{day.name ?? `Gün ${i + 1}`}</h3>
              {day.total_calories && <p className="text-xs text-muted-foreground">~{day.total_calories} kcal</p>}
              <div className="mt-3 space-y-3">
                {(day.meals ?? []).map((m: any, j: number) => (
                  <div key={j} className="rounded-lg bg-muted/40 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{m.name}</p>
                      {m.calories && <span className="text-xs text-muted-foreground">{m.calories} kcal</span>}
                    </div>
                    {m.items && (
                      <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
                        {m.items.map((it: string, k: number) => <li key={k}>{it}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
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
    </div>
  );
}
