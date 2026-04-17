import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Apple,
  HeartPulse,
  Activity,
  Salad,
  Baby,
  Briefcase,
  Check,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hizmetler")({
  head: () => ({
    meta: [
      { title: `Hizmetler — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "Kişiye özel beslenme danışmanlığı: kilo yönetimi, hastalıklarda beslenme, sporcu beslenmesi, çocuk ve aile beslenmesi, kurumsal eğitim.",
      },
      { property: "og:title", content: `Hizmetler — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "Kişiye özel beslenme danışmanlığı hizmetleri.",
      },
    ],
  }),
  component: ServicesPage,
});

const services = [
  {
    icon: Apple,
    title: "Kilo Yönetimi",
    desc: "Sürdürülebilir alışkanlıklarla sağlıklı kilo verme veya kilo alma süreci.",
    bullets: ["Antropometrik ölçüm", "Haftalık takip", "Kişiye özel beslenme planı"],
  },
  {
    icon: HeartPulse,
    title: "Hastalıklarda Beslenme",
    desc: "Diyabet, hipertansiyon, PCOS, tiroid gibi durumlarda hekim iş birliğiyle planlama.",
    bullets: ["Tahlil değerlendirmesi", "Hekim iş birliği", "Bireyselleştirilmiş plan"],
  },
  {
    icon: Activity,
    title: "Sporcu Beslenmesi",
    desc: "Antrenman ve performans hedeflerine uygun makro/mikro besin planları.",
    bullets: ["Antrenman bazlı planlama", "Suplementasyon önerileri", "Performans takibi"],
  },
  {
    icon: Salad,
    title: "Vejetaryen / Vegan Beslenme",
    desc: "Bitki bazlı beslenmede yeterli protein ve mikro besin alımının planlanması.",
    bullets: ["B12, demir, omega-3 takibi", "Dengeli öğün planları", "Pratik tarifler"],
  },
  {
    icon: Baby,
    title: "Çocuk & Aile Beslenmesi",
    desc: "Yaşa uygun, dengeli ve uygulanabilir aile beslenme rehberliği.",
    bullets: ["Yaş grubuna uygun menüler", "Seçici yeme yaklaşımı", "Aile danışmanlığı"],
  },
  {
    icon: Briefcase,
    title: "Kurumsal Beslenme",
    desc: "İşyerleri için sağlıklı çalışan programları ve eğitim oturumları.",
    bullets: ["Workshop ve eğitim", "Ofis menü değerlendirmesi", "Bireysel ön taramalar"],
  },
];

function ServicesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Hizmetler"
        title="Size en uygun çözümü birlikte bulalım"
        description="İhtiyaçlarınıza ve yaşam tarzınıza uygun, kişiye özel beslenme danışmanlığı seçenekleri."
      />

      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <article
              key={s.title}
              className="flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:border-brand/40 hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <s.icon className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-xl font-semibold text-foreground">{s.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {s.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-12 rounded-3xl border border-border bg-muted/30 p-8 text-center md:p-12">
          <h2 className="text-2xl font-bold text-foreground md:text-3xl">
            Hangi hizmetin size uygun olduğundan emin değil misiniz?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
            Kısa bir ön görüşme ile birlikte değerlendirelim.
          </p>
          <Button asChild className="mt-5 bg-brand text-brand-foreground hover:bg-brand/90">
            <Link to="/randevu">
              Ön görüşme talep et
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
