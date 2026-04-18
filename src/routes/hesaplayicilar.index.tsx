import { createFileRoute, Link } from "@tanstack/react-router";
import { Calculator, Flame, Scale, PieChart } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/")({
  head: () => ({
    meta: [
      { title: `Beslenme Hesaplayıcıları — ${siteConfig.name}` },
      {
        name: "description",
        content: "Ücretsiz BKİ, BMR, günlük kalori ihtiyacı, makro dağılımı ve ideal kilo hesaplayıcıları. Hızlı, doğru, kullanımı kolay.",
      },
      { property: "og:title", content: `Beslenme Hesaplayıcıları — ${siteConfig.name}` },
      { property: "og:description", content: "BKİ, BMR, kalori, makro ve ideal kilo hesaplayıcıları." },
    ],
  }),
  component: CalculatorsHub,
});

const items = [
  { to: "/hesaplayicilar/bki", icon: Scale, title: "BKİ Hesaplayıcı", text: "Boy ve kilonuza göre Vücut Kitle İndeksi." },
  { to: "/hesaplayicilar/bmr", icon: Flame, title: "BMR Hesaplayıcı", text: "Bazal metabolizma hızı (Mifflin-St Jeor)." },
  { to: "/hesaplayicilar/kalori", icon: Calculator, title: "Günlük Kalori İhtiyacı", text: "Aktivite seviyesine göre TDEE." },
  { to: "/hesaplayicilar/makro", icon: PieChart, title: "Makro Dağılımı", text: "Protein, karbonhidrat, yağ önerisi." },
  { to: "/hesaplayicilar/ideal-kilo", icon: Scale, title: "İdeal Kilo", text: "Boyunuza göre ideal kilo aralığı." },
] as const;

function CalculatorsHub() {
  return (
    <>
      <PageHeader
        eyebrow="Ücretsiz araçlar"
        title="Beslenme Hesaplayıcıları"
        description="Sağlığınız ve hedefleriniz için hızlı, bilimsel temelli hesaplamalar."
      />
      <section className="container mx-auto px-4 py-12">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <Link
              key={it.to}
              to={it.to}
              className="group rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-lg"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <it.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-foreground group-hover:text-brand">{it.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{it.text}</p>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-xs text-muted-foreground">
          * Bu hesaplayıcılar genel bilgilendirme amaçlıdır, kişisel sağlık tavsiyesi yerine geçmez.
        </p>
      </section>
    </>
  );
}
