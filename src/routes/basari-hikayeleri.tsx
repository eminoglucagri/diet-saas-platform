import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { ShareButton } from "@/components/pwa/ShareButton";
import { supabase } from "@/integrations/supabase/client";
import { siteConfig } from "@/config/site";

type Story = {
  id: string;
  title: string;
  client_display_name: string | null;
  story: string | null;
  before_image_url: string | null;
  after_image_url: string | null;
  weight_lost_kg: number | null;
  duration_weeks: number | null;
};

export const Route = createFileRoute("/basari-hikayeleri")({
  head: () => ({
    meta: [
      { title: `Başarı Hikayeleri — ${siteConfig.name}` },
      {
        name: "description",
        content: "Danışanlarımızın gerçek sürdürülebilir dönüşüm hikayeleri. Öncesi-sonrası, kilo, süre.",
      },
      { property: "og:title", content: `Başarı Hikayeleri — ${siteConfig.name}` },
      { property: "og:description", content: "Sürdürülebilir dönüşüm hikayeleri." },
    ],
  }),
  component: StoriesPage,
});

function StoriesPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("success_stories")
        .select("id,title,client_display_name,story,before_image_url,after_image_url,weight_lost_kg,duration_weeks")
        .eq("is_published", true)
        .eq("consent_granted", true)
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false });
      setStories(data ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Sürdürülebilir dönüşüm"
        title="Başarı Hikayeleri"
        description="Danışanlarımızın yargısız, sürdürülebilir ve sağlıklı yolculukları."
      />

      <section className="container mx-auto px-4 py-12 md:py-16">
        {loading ? (
          <p className="text-muted-foreground">Yükleniyor...</p>
        ) : stories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-brand" />
            <h2 className="mt-3 text-xl font-semibold">Yakında burada hikayeler olacak</h2>
            <p className="mt-1 text-muted-foreground">İlk hikayenin sahibi siz olabilirsiniz.</p>
            <Button asChild className="mt-5 bg-brand text-brand-foreground hover:bg-brand/90">
              <Link to="/on-degerlendirme">Ücretsiz Değerlendirme</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            {stories.map((s) => (
              <article key={s.id} className="overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg">
                <div className="grid grid-cols-2">
                  <figure className="relative">
                    {s.before_image_url ? (
                      <img src={s.before_image_url} alt="Öncesi" className="aspect-square w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">Öncesi</div>
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium">Öncesi</span>
                  </figure>
                  <figure className="relative">
                    {s.after_image_url ? (
                      <img src={s.after_image_url} alt="Sonrası" className="aspect-square w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">Sonrası</div>
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-brand-foreground">Sonrası</span>
                  </figure>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  {s.client_display_name && (
                    <p className="text-sm text-muted-foreground">— {s.client_display_name}</p>
                  )}
                  {s.story && <p className="mt-3 text-sm text-foreground">{s.story}</p>}
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                    {s.weight_lost_kg != null && (
                      <span className="rounded-full bg-brand/10 px-3 py-1 text-brand">−{s.weight_lost_kg} kg</span>
                    )}
                    {s.duration_weeks != null && (
                      <span className="rounded-full bg-muted px-3 py-1 text-muted-foreground">{s.duration_weeks} hafta</span>
                    )}
                    <ShareButton
                      title={`${s.title} — ${siteConfig.name}`}
                      text={s.story ?? "Sürdürülebilir dönüşüm hikayesi"}
                      label="Paylaş"
                      className="ml-auto"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="mt-10 text-xs text-muted-foreground">
          * Bireysel sonuçlar değişkenlik gösterir. Tüm görseller danışan açık rızasıyla yayınlanmıştır.
        </p>
      </section>
    </>
  );
}
