import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/diyet-planlari/$id")({
  component: PlanDetail,
});

function PlanDetail() {
  const { id } = Route.useParams();
  const [plan, setPlan] = useState<any>(null);

  useEffect(() => {
    supabase.from("diet_plans").select("*, clients(full_name,email)").eq("id", id).single().then(({ data }) => setPlan(data));
  }, [id]);

  if (!plan) return <div className="text-sm text-muted-foreground">Yükleniyor...</div>;

  const data = plan.plan_data ?? {};

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/admin/diyet-planlari" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Planlara dön
      </Link>
      <div>
        <div className="flex items-center gap-2">
          {plan.ai_generated && <Sparkles className="h-5 w-5 text-brand" />}
          <h1 className="text-2xl font-bold">{plan.title}</h1>
        </div>
        <p className="text-sm text-muted-foreground">{plan.clients?.full_name} · {plan.daily_calorie_target} kcal/gün</p>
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
