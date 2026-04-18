import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Utensils, ShoppingCart, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import jsPDF from "jspdf";

export const Route = createFileRoute("/panel/plan/$id")({
  component: PlanDetail,
});

type Meal = { name: string; items: string[]; calories?: number };
type Day = { day: string; meals: Meal[] };
type PlanData = { title?: string; description?: string; days?: Day[]; tips?: string[]; disclaimer?: string };
type Plan = {
  id: string;
  title: string;
  description: string | null;
  daily_calorie_target: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  plan_data: PlanData;
};

function PlanDetail() {
  const { id } = Route.useParams();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("diet_plans")
        .select("id,title,description,daily_calorie_target,protein_g,carbs_g,fat_g,plan_data")
        .eq("id", id)
        .maybeSingle();
      setPlan(data as Plan | null);
      setLoading(false);
    })();
  }, [id]);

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
      <h1 className="text-xl font-bold">{plan.title}</h1>
      {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}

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
              {d.meals.map((m, j) => (
                <li key={j} className="rounded-xl bg-muted/40 p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-sm font-medium"><Utensils className="h-3.5 w-3.5 text-brand" /> {m.name}</p>
                    {m.calories != null && <span className="text-xs text-muted-foreground">{m.calories} kcal</span>}
                  </div>
                  <ul className="ml-5 list-disc space-y-0.5 text-sm">
                    {m.items.map((it, k) => <li key={k}>{it}</li>)}
                  </ul>
                </li>
              ))}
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
