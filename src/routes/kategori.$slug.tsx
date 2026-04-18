import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ChefHat, FileText } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { siteConfig } from "@/config/site";

type CategoryDef = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  blogTags: string[];
  recipeTags: string[];
};

const CATEGORIES: Record<string, CategoryDef> = {
  hamilelik: {
    slug: "hamilelik",
    title: "Hamilelik Beslenmesi",
    description: "Anne ve bebek sağlığı için hamilelikte doğru beslenme rehberi.",
    intro:
      "Hamilelikte yeterli ve dengeli beslenme, hem annenin hem de bebeğin sağlığı için kritik önem taşır. Folik asit, demir, kalsiyum ve omega-3 ihtiyacı artarken günlük kalori ihtiyacı da değişir. Bu kategoride hamilelik dönemine özel öneriler bulabilirsiniz.",
    blogTags: ["hamilelik", "gebelik", "anne sağlığı"],
    recipeTags: ["hamilelik", "yüksek protein"],
  },
  diyabet: {
    slug: "diyabet",
    title: "Diyabet Beslenmesi",
    description: "Tip 1, Tip 2 diyabet ve insülin direncinde beslenme yönetimi.",
    intro:
      "Diyabet ve insülin direnci yönetiminde beslenme tedavinin temel taşıdır. Glisemik indeks, karbonhidrat sayımı ve düzenli öğün düzeni kan şekerini dengelemenize yardımcı olur. Düşük glisemik indeksli, lif açısından zengin tarifler bu kategoride.",
    blogTags: ["diyabet", "insülin direnci", "kan şekeri"],
    recipeTags: ["düşük karb", "glisemik indeks"],
  },
  sporcu: {
    slug: "sporcu",
    title: "Sporcu Beslenmesi",
    description: "Performans, kas kazanımı ve toparlanma için sporcu beslenmesi.",
    intro:
      "Antrenman performansınızı artırmak, kas kazanmak veya yağ yakmak için doğru zamanlama ve makro dağılımı şarttır. Antrenman öncesi ve sonrası beslenme, protein ihtiyacı ve hidrasyon konularında pratik bilgiler.",
    blogTags: ["sporcu", "performans", "kas kazanımı", "protein"],
    recipeTags: ["yüksek protein", "sporcu"],
  },
  pcos: {
    slug: "pcos",
    title: "PCOS Beslenmesi",
    description: "Polikistik over sendromunda beslenme ve yaşam tarzı önerileri.",
    intro:
      "PCOS (polikistik over sendromu), insülin direnciyle yakından ilişkilidir ve doğru beslenme ile semptomlar belirgin şekilde azaltılabilir. Düşük glisemik yüklü, anti-inflamatuar ve dengeli bir beslenme planı önerilir.",
    blogTags: ["pcos", "polikistik over", "kadın sağlığı", "hormonal denge"],
    recipeTags: ["düşük karb", "glisemik indeks"],
  },
};

type BlogPost = { id: string; slug: string; title: string; excerpt: string | null; cover_image_url: string | null; published_at: string | null };
type Recipe = { id: string; name: string; description: string | null; image_url: string | null; calories_per_serving: number | null };

export const Route = createFileRoute("/kategori/$slug")({
  beforeLoad: ({ params }) => {
    if (!CATEGORIES[params.slug]) throw notFound();
  },
  head: ({ params }) => {
    const cat = CATEGORIES[params.slug];
    if (!cat) return { meta: [] };
    return {
      meta: [
        { title: `${cat.title} — ${siteConfig.name}` },
        { name: "description", content: cat.description },
        { property: "og:title", content: `${cat.title} — ${siteConfig.name}` },
        { property: "og:description", content: cat.description },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="container mx-auto px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">Kategori bulunamadı</h1>
      <Link to="/blog" className="mt-4 inline-block text-brand hover:underline">Blog'a dön</Link>
    </div>
  ),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const cat = CATEGORIES[slug]!;
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: blogData }, { data: recipeData }] = await Promise.all([
        supabase
          .from("blog_posts")
          .select("id,slug,title,excerpt,cover_image_url,published_at")
          .eq("status", "published")
          .or(cat.blogTags.map((t) => `tags.cs.{${t}}`).join(","))
          .order("published_at", { ascending: false })
          .limit(9),
        supabase
          .from("recipes")
          .select("id,name,description,image_url,calories_per_serving")
          .eq("is_public", true)
          .or(cat.recipeTags.map((t) => `tags.cs.{${t}}`).join(","))
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      setPosts(blogData ?? []);
      setRecipes(recipeData ?? []);
      setLoading(false);
    })();
  }, [slug]);

  return (
    <>
      <PageHeader eyebrow="Kategori" title={cat.title} description={cat.description} />

      <section className="container mx-auto max-w-4xl px-4 py-10">
        <p className="text-base leading-relaxed text-foreground">{cat.intro}</p>
      </section>

      <section className="container mx-auto px-4 pb-12">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">İlgili Yazılar</h2>
          <Link to="/blog" className="inline-flex items-center text-sm text-brand hover:underline">
            Tüm yazılar <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <p className="text-muted-foreground">Yükleniyor...</p>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">Bu kategoride henüz yazı yok.</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.id}
                to="/blog/$slug"
                params={{ slug: p.slug }}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg"
              >
                {p.cover_image_url ? (
                  <img src={p.cover_image_url} alt={p.title} className="aspect-video w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex aspect-video items-center justify-center bg-muted">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div className="p-5">
                  <h3 className="line-clamp-2 text-lg font-semibold group-hover:text-brand">{p.title}</h3>
                  {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="container mx-auto px-4 pb-16">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Önerilen Tarifler</h2>
          <Link to="/tarifler" className="inline-flex items-center text-sm text-brand hover:underline">
            Tüm tarifler <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <p className="text-muted-foreground">Yükleniyor...</p>
        ) : recipes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <ChefHat className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">Bu kategoride henüz tarif yok.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recipes.map((r) => (
              <article key={r.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                {r.image_url ? (
                  <img src={r.image_url} alt={r.name} className="aspect-video w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex aspect-video items-center justify-center bg-muted">
                    <ChefHat className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div className="p-5">
                  <h3 className="line-clamp-2 text-lg font-semibold">{r.name}</h3>
                  {r.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>}
                  {r.calories_per_serving != null && (
                    <p className="mt-2 text-xs text-muted-foreground">{r.calories_per_serving} kcal / porsiyon</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
