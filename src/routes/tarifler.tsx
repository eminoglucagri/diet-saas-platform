import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, ChefHat, Clock, Flame } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { siteConfig } from "@/config/site";

type Recipe = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  category: string | null;
  tags: string[] | null;
  calories_per_serving: number | null;
  prep_time_min: number | null;
  cook_time_min: number | null;
  servings: number | null;
};

const TAG_FILTERS = [
  { key: "vegan", label: "Vegan" },
  { key: "vejetaryen", label: "Vejetaryen" },
  { key: "glutensiz", label: "Glutensiz" },
  { key: "düşük karb", label: "Düşük Karb" },
  { key: "yüksek protein", label: "Yüksek Protein" },
  { key: "sporcu", label: "Sporcu" },
] as const;

const CALORIE_RANGES = [
  { key: "all", label: "Tüm kaloriler", min: null, max: null },
  { key: "0-200", label: "< 200 kcal", min: 0, max: 200 },
  { key: "200-400", label: "200 – 400 kcal", min: 200, max: 400 },
  { key: "400-600", label: "400 – 600 kcal", min: 400, max: 600 },
  { key: "600+", label: "600+ kcal", min: 600, max: null },
] as const;

export const Route = createFileRoute("/tarifler")({
  head: () => ({
    meta: [
      { title: `Sağlıklı Tarifler — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "Vegan, glutensiz, yüksek protein ve düşük karbonhidratlı sağlıklı tarif kütüphanesi. Kalori ve makro değerleriyle.",
      },
      { property: "og:title", content: `Sağlıklı Tarifler — ${siteConfig.name}` },
      { property: "og:description", content: "Diyetisyen onaylı sağlıklı tarif arşivi." },
    ],
  }),
  component: RecipesIndex,
});

function RecipesIndex() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [calRange, setCalRange] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("recipes")
        .select("id,name,description,image_url,category,tags,calories_per_serving,prep_time_min,cook_time_min,servings")
        .eq("is_public", true)
        .order("created_at", { ascending: false });
      setRecipes(data ?? []);
      setLoading(false);
    })();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) => r.category && set.add(r.category));
    return Array.from(set).sort();
  }, [recipes]);

  const filtered = useMemo(() => {
    const range = CALORIE_RANGES.find((c) => c.key === calRange)!;
    return recipes.filter((r) => {
      if (q) {
        const hay = `${r.name} ${r.description ?? ""}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      if (category !== "all" && r.category !== category) return false;
      if (activeTags.length) {
        const tags = (r.tags ?? []).map((t) => t.toLowerCase());
        if (!activeTags.every((t) => tags.includes(t.toLowerCase()))) return false;
      }
      if (range.min != null || range.max != null) {
        const c = r.calories_per_serving;
        if (c == null) return false;
        if (range.min != null && c < range.min) return false;
        if (range.max != null && c > range.max) return false;
      }
      return true;
    });
  }, [recipes, q, activeTags, calRange, category]);

  const toggleTag = (t: string) =>
    setActiveTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  return (
    <>
      <PageHeader
        eyebrow="Sağlıklı tarifler"
        title="Tarif Kütüphanesi"
        description="Diyetisyen onaylı, kalori ve makro değerleriyle birlikte sunulan sağlıklı tarifler."
      />

      <section className="container mx-auto px-4 py-10">
        <div className="rounded-2xl border border-border bg-card p-4 md:p-6">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tarif ara..."
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue placeholder="Kategori" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm kategoriler</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={calRange} onValueChange={setCalRange}>
              <SelectTrigger><SelectValue placeholder="Kalori aralığı" /></SelectTrigger>
              <SelectContent>
                {CALORIE_RANGES.map((c) => (
                  <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {TAG_FILTERS.map((t) => {
              const on = activeTags.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => toggleTag(t.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    on
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
            {(activeTags.length > 0 || category !== "all" || calRange !== "all" || q) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActiveTags([]);
                  setCategory("all");
                  setCalRange("all");
                  setQ("");
                }}
              >
                Filtreleri temizle
              </Button>
            )}
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <p className="text-muted-foreground">Yükleniyor...</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center">
              <ChefHat className="mx-auto h-10 w-10 text-brand" />
              <h3 className="mt-3 text-lg font-semibold">Tarif bulunamadı</h3>
              <p className="mt-1 text-sm text-muted-foreground">Farklı filtrelerle tekrar deneyin.</p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">{filtered.length} tarif</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((r) => {
                  const total = (r.prep_time_min ?? 0) + (r.cook_time_min ?? 0);
                  return (
                    <article key={r.id} className="overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg">
                      {r.image_url ? (
                        <img src={r.image_url} alt={r.name} className="aspect-video w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex aspect-video items-center justify-center bg-muted text-muted-foreground">
                          <ChefHat className="h-10 w-10" />
                        </div>
                      )}
                      <div className="p-5">
                        {r.category && (
                          <span className="inline-block rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand">
                            {r.category}
                          </span>
                        )}
                        <h3 className="mt-2 line-clamp-2 text-lg font-semibold text-foreground">{r.name}</h3>
                        {r.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                          {total > 0 && (
                            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {total} dk</span>
                          )}
                          {r.calories_per_serving != null && (
                            <span className="inline-flex items-center gap-1"><Flame className="h-3.5 w-3.5" /> {r.calories_per_serving} kcal</span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
