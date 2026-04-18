import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles, Loader2, ChefHat, Clock, Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/tarifler")({
  component: RecipesPage,
});

type Recipe = {
  name: string;
  description: string;
  category: string;
  servings: number;
  prep_time_min: number;
  cook_time_min: number;
  ingredients: string[];
  instructions: string;
  calories_per_serving: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  tags?: string[];
};

function RecipesPage() {
  const { user } = useAuth();
  const [client, setClient] = useState<any>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("clients").select("*").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setClient(data));
  }, [user]);

  async function generate() {
    if (!client) { toast.error("Danışan profili bulunamadı"); return; }
    setLoading(true);
    try {
      // Edge function artık JWT'den danışan + aktif plan bağlamını otomatik çekiyor.
      // Body'deki `client` sadece fallback olarak kalıyor.
      const { data, error } = await supabase.functions.invoke("ai-recipe-suggest", {
        body: { client, count: 5 },
      });
      if (error) throw error;
      if (!data?.recipes) throw new Error("Tarif üretilemedi");
      setRecipes(data.recipes);
      toast.success("Planına uygun 5 tarif hazır");
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Sana Özel Tarifler</h1>
        <Button onClick={generate} disabled={loading} size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        </Button>
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        Hedefin, beslenme tercihlerin ve alerjilerine göre AI önerileri.
      </p>

      {recipes.length === 0 && !loading && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <ChefHat className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">
            "Üret" butonuna basarak sana özel 5 tarif al.
          </p>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand" />
          <p className="mt-2 text-sm text-muted-foreground">Tarifler hazırlanıyor...</p>
        </div>
      )}

      <div className="space-y-3">
        {recipes.map((r, i) => (
          <article key={i} className="rounded-2xl border border-border bg-card p-4">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              className="flex w-full items-start justify-between gap-3 text-left"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.description}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Flame className="h-3 w-3" />{r.calories_per_serving} kcal</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{(r.prep_time_min ?? 0) + (r.cook_time_min ?? 0)} dk</span>
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 text-brand">{r.category}</span>
                </div>
              </div>
            </button>

            {open === i && (
              <div className="mt-3 border-t border-border pt-3">
                <p className="text-xs font-semibold text-muted-foreground">MALZEMELER</p>
                <ul className="mt-1 ml-5 list-disc space-y-0.5 text-sm">
                  {r.ingredients.map((ing, k) => <li key={k}>{ing}</li>)}
                </ul>
                <p className="mt-3 text-xs font-semibold text-muted-foreground">HAZIRLANIŞI</p>
                <p className="mt-1 whitespace-pre-line text-sm">{r.instructions}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-muted/50 p-2"><p className="font-semibold">{r.protein_g}g</p><p className="text-muted-foreground">protein</p></div>
                  <div className="rounded-lg bg-muted/50 p-2"><p className="font-semibold">{r.carbs_g}g</p><p className="text-muted-foreground">karb</p></div>
                  <div className="rounded-lg bg-muted/50 p-2"><p className="font-semibold">{r.fat_g}g</p><p className="text-muted-foreground">yağ</p></div>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
