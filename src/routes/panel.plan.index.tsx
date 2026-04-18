import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ClipboardList, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/panel/plan/")({
  component: PlanList,
});

type Plan = { id: string; title: string; description: string | null; daily_calorie_target: number | null; is_active: boolean; created_at: string };

function PlanList() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("id").eq("user_id", user.id).maybeSingle();
      if (!c.data) return;
      const { data } = await supabase
        .from("diet_plans")
        .select("id,title,description,daily_calorie_target,is_active,created_at")
        .eq("client_id", c.data.id)
        .order("created_at", { ascending: false });
      setPlans(data ?? []);
    })();
  }, [user]);

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <h1 className="mb-5 text-xl font-bold">Diyet Planlarım</h1>
      {plans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Henüz diyet planınız yok.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {plans.map((p) => (
            <li key={p.id}>
              <Link
                to="/panel/plan/$id"
                params={{ id: p.id }}
                className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 hover:border-brand"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{p.title}</p>
                    {p.is_active && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">Aktif</span>}
                  </div>
                  {p.daily_calorie_target && <p className="mt-0.5 text-xs text-muted-foreground">{p.daily_calorie_target} kcal/gün</p>}
                  <p className="mt-0.5 text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString("tr-TR")}</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
