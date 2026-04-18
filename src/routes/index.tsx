import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Apple,
  Activity,
  HeartPulse,
  Salad,
  Sparkles,
  Calendar,
  ShieldCheck,
  ArrowRight,
  Quote,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { getSiteConfig } from "@/config/site-dynamic";
import { supabase } from "@/integrations/supabase/client";
import heroImage from "@/assets/hero-dietitian.jpg";
import { useTenant } from "@/hooks/useTenant";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: siteConfig.title },
      { name: "description", content: siteConfig.description },
      { property: "og:title", content: siteConfig.title },
      { property: "og:description", content: siteConfig.description },
    ],
  }),
  component: HomePage,
});

type Testimonial = { id: string; display_name: string; rating: number; title: string | null; content: string };

const services = [
  {
    icon: Apple,
    title: "Kilo Yönetimi",
    desc: "Sürdürülebilir alışkanlıklarla sağlıklı kilo verme veya kilo alma süreci.",
  },
  {
    icon: HeartPulse,
    title: "Hastalıklarda Beslenme",
    desc: "Diyabet, hipertansiyon, PCOS, tiroid gibi durumlarda hekim iş birliğiyle planlama.",
  },
  {
    icon: Activity,
    title: "Sporcu Beslenmesi",
    desc: "Antrenman ve performans hedeflerine uygun makro/mikro besin planları.",
  },
  {
    icon: Salad,
    title: "Çocuk & Aile Beslenmesi",
    desc: "Yaşa uygun, dengeli ve uygulanabilir aile beslenme rehberliği.",
  },
];

const stats = [
  { value: "10+", label: "Yıllık deneyim" },
  { value: "1.500+", label: "Mutlu danışan" },
  { value: "%92", label: "Hedefine ulaşan" },
  { value: "4.9/5", label: "Danışan memnuniyeti" },
];

const fallbackTestimonials: Testimonial[] = [
  { id: "f1", display_name: "Selin K.", rating: 5, title: null, content: "Hayatımın en sürdürülebilir beslenme programını oluşturduk. Aç kalmadan, kendimi suçlamadan ilerliyorum." },
  { id: "f2", display_name: "Mert A.", rating: 5, title: null, content: "Sporcu olarak performansımı artırırken sağlığımı da koruyabildim. Profesyonel ve içten bir yaklaşım." },
  { id: "f3", display_name: "Ayşegül D.", rating: 5, title: null, content: "Online görüşmeler çok pratik. Haftalık takip sayesinde motivasyonum hiç düşmedi." },
];

function HomePage() {
  const { tenant } = useTenant();
  const config = tenant ? getSiteConfig(tenant) : siteConfig;
  const [testimonials, setTestimonials] = useState<Testimonial[]>(fallbackTestimonials);

  useEffect(() => {
    supabase
      .from("testimonials")
      .select("id, display_name, rating, title, content")
      .eq("status", "approved")
      .eq("is_published", true)
      .order("display_order", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data && data.length > 0) setTestimonials(data as Testimonial[]);
      });
  }, []);

  const avgRating = testimonials.reduce((s, t) => s + t.rating, 0) / Math.max(testimonials.length, 1);
  const reviewJsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: config.name,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: avgRating.toFixed(1),
      reviewCount: testimonials.length,
      bestRating: 5,
      worstRating: 1,
    },
    review: testimonials.slice(0, 5).map((t) => ({
      "@type": "Review",
      author: { "@type": "Person", name: t.display_name },
      reviewRating: { "@type": "Rating", ratingValue: t.rating, bestRating: 5 },
      reviewBody: t.content,
      ...(t.title ? { name: t.title } : {}),
    })),
  };

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-soft to-background">
        <div className="container mx-auto grid gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
              <Sparkles className="h-3.5 w-3.5" />
              Bilimsel · Kişiye Özel · Sürdürülebilir
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-foreground md:text-6xl">
              Sağlıklı yaşam,{" "}
              <span className="text-brand">size özel bir plan</span> ile başlar.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              {config.tagline}. Online ve yüz yüze görüşme seçenekleriyle, hedeflerinize
              uygun beslenme programı.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-brand text-brand-foreground hover:bg-brand/90">
                <Link to="/randevu">
                  <Calendar className="mr-1 h-4 w-4" />
                  Randevu Al
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/hizmetler">
                  Hizmetleri İncele
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="mt-8 flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <span>1.500+ danışan tarafından tercih edildi</span>
            </div>
          </div>

          <div className="relative">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl shadow-xl">
              <img
                src={heroImage}
                alt={`${config.name} — Diyet Danışmanlığı`}
                className="h-full w-full object-cover"
                width={1024}
                height={1280}
              />
            </div>
            <div className="absolute -bottom-4 -left-4 hidden rounded-xl border border-border bg-card p-4 shadow-lg md:block">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10">
                  <ShieldCheck className="h-5 w-5 text-brand" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">KVKK uyumlu</p>
                  <p className="text-xs text-muted-foreground">Verileriniz güvende</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border bg-muted/30">
        <div className="container mx-auto grid grid-cols-2 gap-6 px-4 py-10 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-3xl font-bold text-foreground md:text-4xl">{s.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium uppercase tracking-wider text-brand">Hizmetler</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Uzmanlık alanlarım
          </h2>
          <p className="mt-3 text-muted-foreground">
            İhtiyaçlarınıza ve yaşam tarzınıza uygun, kişiye özel beslenme çözümleri.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <div
              key={s.title}
              className="rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10">
                <s.icon className="h-6 w-6 text-brand" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-foreground">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Button asChild variant="outline">
            <Link to="/hizmetler">
              Tüm hizmetleri gör
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-muted/30">
        <div className="container mx-auto px-4 py-16 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium uppercase tracking-wider text-brand">
              Nasıl çalışıyoruz?
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              3 adımda sürece başlayın
            </h2>
          </div>

          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                n: "01",
                title: "Ön görüşme",
                desc: "Hedeflerinizi, alışkanlıklarınızı ve sağlık geçmişinizi konuşuyoruz.",
              },
              {
                n: "02",
                title: "Kişisel plan",
                desc: "Ölçümler ve verilere dayalı, size uygun beslenme planı hazırlanır.",
              },
              {
                n: "03",
                title: "Takip & destek",
                desc: "Haftalık görüşme ve dijital takip ile süreç beraber yürütülür.",
              },
            ].map((step) => (
              <li
                key={step.n}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <span className="text-sm font-bold text-brand">{step.n}</span>
                <h3 className="mt-2 text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Testimonials */}
      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium uppercase tracking-wider text-brand">
            Danışanlarım anlatıyor
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Gerçek deneyimler
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {testimonials.map((t) => (
            <figure
              key={t.id}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <Quote className="h-6 w-6 text-brand/40" />
              <div className="mt-2 flex gap-0.5">
                {[...Array(t.rating)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              {t.title && (
                <p className="mt-2 text-sm font-semibold text-foreground">{t.title}</p>
              )}
              <blockquote className="mt-2 text-sm text-foreground">"{t.content}"</blockquote>
              <figcaption className="mt-4 text-sm font-medium text-muted-foreground">
                — {t.display_name}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 pb-20">
        <div className="rounded-3xl bg-brand p-10 text-brand-foreground md:p-14">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
                Sağlıklı yaşam yolculuğunuza bugün başlayın
              </h2>
              <p className="mt-2 max-w-2xl text-brand-foreground/80">
                İlk görüşme için randevu oluşturun, size en uygun planı birlikte
                belirleyelim.
              </p>
            </div>
            <Button asChild size="lg" variant="secondary" className="md:justify-self-end">
              <Link to="/randevu">
                Randevu Al
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
