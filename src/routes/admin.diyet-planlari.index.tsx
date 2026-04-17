import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/diyet-planlari/")({
  component: DietPlansList,
});

function DietPlansList() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    supabase.from("diet_plans").select("*, clients(full_name)").order("created_at", { ascending: false }).then(({ data }) => setItems(data ?? []));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">AI Diyet Planları</h1>
          <p className="text-sm text-muted-foreground">{items.length} plan</p>
        </div>
        <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to="/admin/diyet-planlari/yeni"><Sparkles className="mr-1 h-4 w-4" /> Yeni Plan Üret</Link>
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((p: any) => (
          <Link to={"/admin/diyet-planlari/$id" as string} params={{ id: p.id }} key={p.id}
            className="rounded-xl border border-border bg-card p-5 transition-all hover:border-brand/40 hover:shadow-md">
            <div className="flex items-center gap-2">
              {p.ai_generated && <Sparkles className="h-4 w-4 text-brand" />}
              <h3 className="font-semibold">{p.title}</h3>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{p.clients?.full_name}</p>
            <p className="mt-2 text-xs text-muted-foreground">{p.daily_calorie_target ? `${p.daily_calorie_target} kcal/gün` : ""}</p>
          </Link>
        ))}
        {items.length === 0 && (
          <div className="md:col-span-3 rounded-xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            Henüz plan yok. <Link to="/admin/diyet-planlari/yeni" className="text-brand hover:underline">İlk planı üret</Link>
          </div>
        )}
      </div>
    </div>
  );
}
