import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/tarifler/")({
  component: RecipesPage,
});

function RecipesPage() {
  const [ingredients, setIngredients] = useState("");
  const [recipe, setRecipe] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!ingredients.trim()) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-recipe", {
        body: { ingredients },
      });
      if (error) throw error;
      setRecipe(data?.recipe ?? null);
    } catch (e: any) { toast.error(e.message ?? "Hata"); }
    setBusy(false);
  }

  async function saveRecipe() {
    if (!recipe) return;
    const { error } = await supabase.from("recipes").insert({
      name: recipe.name,
      description: recipe.description,
      ingredients: recipe.ingredients ?? [],
      instructions: recipe.instructions,
      calories_per_serving: recipe.calories_per_serving,
      protein_g: recipe.protein_g,
      carbs_g: recipe.carbs_g,
      fat_g: recipe.fat_g,
      ai_generated: true,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Tarif kaydedildi");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Tarif Üretici</h1>
        <p className="text-sm text-muted-foreground">Malzemeleri yazın, sağlıklı tarif önerelim</p>
      </div>

      <form onSubmit={generate} className="space-y-3 rounded-xl border border-border bg-card p-6">
        <div>
          <Label>Eldeki malzemeler</Label>
          <Input value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="örn. tavuk göğsü, brokoli, bulgur, zeytinyağı" />
        </div>
        <Button type="submit" disabled={busy} className="bg-brand text-brand-foreground hover:bg-brand/90">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Tarif Üret
        </Button>
      </form>

      {recipe && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{recipe.name}</h2>
            <Button onClick={saveRecipe} variant="outline" size="sm">Kaydet</Button>
          </div>
          <p className="text-sm text-muted-foreground">{recipe.description}</p>
          {recipe.calories_per_serving && (
            <div className="flex gap-3 text-sm">
              <span className="rounded-full bg-brand/10 px-3 py-1 text-brand">{recipe.calories_per_serving} kcal</span>
              {recipe.protein_g && <span className="rounded-full bg-muted px-3 py-1">{recipe.protein_g}g protein</span>}
              {recipe.carbs_g && <span className="rounded-full bg-muted px-3 py-1">{recipe.carbs_g}g karb</span>}
              {recipe.fat_g && <span className="rounded-full bg-muted px-3 py-1">{recipe.fat_g}g yağ</span>}
            </div>
          )}
          {recipe.ingredients && (
            <div>
              <h3 className="font-semibold">Malzemeler</h3>
              <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                {recipe.ingredients.map((it: string, i: number) => <li key={i}>{it}</li>)}
              </ul>
            </div>
          )}
          {recipe.instructions && (
            <div>
              <h3 className="font-semibold">Hazırlanışı</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{recipe.instructions}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
