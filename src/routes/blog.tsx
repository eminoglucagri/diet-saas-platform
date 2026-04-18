import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";
import { supabase } from "@/integrations/supabase/client";

interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image_url: string | null;
  category: string | null;
  published_at: string | null;
  reading_time: number | null;
}

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: `Blog — ${siteConfig.name}` },
      { name: "description", content: "Beslenme, sağlıklı yaşam ve diyet üzerine bilimsel temelli yazılar." },
      { property: "og:title", content: `Blog — ${siteConfig.name}` },
      { property: "og:description", content: "Beslenme ve sağlıklı yaşam üzerine yazılar." },
    ],
  }),
  component: BlogPage,
});

function BlogPage() {
  const [posts, setPosts] = useState<Post[] | null>(null);

  useEffect(() => {
    supabase
      .from("blog_posts")
      .select("id,slug,title,excerpt,cover_image_url,category,published_at,reading_time")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .then(({ data }) => setPosts(data ?? []));
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Blog"
        title="Beslenme & sağlıklı yaşam"
        description="Bilimsel kaynaklara dayalı, anlaşılır ve uygulanabilir içerikler."
      />
      <section className="container mx-auto px-4 py-16 md:py-20">
        {posts === null ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Calendar className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-foreground">Çok yakında</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              İlk yazılar yakında yayında olacak.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.id}
                to={"/blog/$slug" as string}
                params={{ slug: p.slug }}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                {p.cover_image_url ? (
                  <img src={p.cover_image_url} alt={p.title} className="aspect-[16/10] w-full object-cover" loading="lazy" />
                ) : (
                  <div className="aspect-[16/10] w-full bg-gradient-to-br from-brand/20 to-accent/30" />
                )}
                <div className="p-5">
                  {p.category && (
                    <span className="text-xs font-medium uppercase tracking-wider text-brand">{p.category}</span>
                  )}
                  <h3 className="mt-1 text-lg font-semibold text-foreground group-hover:text-brand">{p.title}</h3>
                  {p.excerpt && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.excerpt}</p>}
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{p.published_at ? new Date(p.published_at).toLocaleDateString("tr-TR") : ""}</span>
                    <span className="inline-flex items-center gap-1 text-brand">
                      Devamı <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
