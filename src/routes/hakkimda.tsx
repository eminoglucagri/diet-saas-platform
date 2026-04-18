import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, Award, Users, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { CertificatesShowcase } from "@/components/site/CertificatesShowcase";
import { siteConfig } from "@/config/site";
import aboutImage from "@/assets/about-foods.jpg";

export const Route = createFileRoute("/hakkimda")({
  head: () => ({
    meta: [
      { title: `Hakkımda — ${siteConfig.name}` },
      {
        name: "description",
        content: `${siteConfig.legal.fullName}, beslenme ve diyet alanında uzman. Eğitim, deneyim ve çalışma yaklaşımı hakkında bilgi.`,
      },
      { property: "og:title", content: `Hakkımda — ${siteConfig.name}` },
      {
        property: "og:description",
        content: `${siteConfig.legal.fullName} hakkında daha fazla bilgi.`,
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Hakkımda"
        title={siteConfig.legal.fullName}
        description="Bilimsel temelli, yargısız ve sürdürülebilir beslenme yaklaşımı."
      />

      <section className="container mx-auto px-4 py-12 md:py-16">
        <img
          src={aboutImage}
          alt="Sağlıklı Akdeniz ve Türk mutfağı malzemeleri"
          className="aspect-[16/9] w-full rounded-2xl object-cover"
          loading="lazy"
          width={1280}
          height={896}
        />
      </section>

      <section className="container mx-auto grid gap-12 px-4 pb-16 md:grid-cols-3 md:pb-20">
        <div className="md:col-span-2 space-y-5 text-foreground">
          <p>
            Merhaba, ben {siteConfig.legal.fullName}. {siteConfig.legal.title} olarak,
            danışanlarımın sadece kilolarını değil; yaşam alışkanlıklarını, ilişkilerini ve
            besinlerle olan bağlarını da iyileştirmeyi hedefliyorum.
          </p>
          <p>
            Çalışmalarımda kanıta dayalı bilgiyi merkeze alır, yargılayıcı olmayan bir
            iletişim kurmaya özen gösteririm. Her birey biriciktir; bu nedenle her plan
            sizin yaşam tarzınız, hedefleriniz ve sağlık durumunuz dikkate alınarak
            oluşturulur.
          </p>
          <p>
            Online ve yüz yüze danışmanlık, kurumsal beslenme eğitimi ve grup programları
            ile farklı ihtiyaçlara cevap veriyorum.
          </p>

          <div className="rounded-xl border border-border bg-muted/30 p-5 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">Önemli not:</strong> Bu site sağlık
              beyanı içermez. Verilen bilgiler genel bilgilendirme amaçlıdır ve tıbbi
              tedavi yerine geçmez. Sağlık sorunlarınız için lütfen hekiminize danışınız.
            </p>
          </div>
        </div>

        <aside className="space-y-4">
          {[
            { icon: GraduationCap, title: "Eğitim", text: "Beslenme ve Diyetetik Lisans" },
            { icon: Award, title: "Sertifikalar", text: "Klinik Beslenme, Sporcu Beslenmesi" },
            { icon: Users, title: "Deneyim", text: "10+ yıl, 1500+ danışan" },
            { icon: Heart, title: "Yaklaşım", text: "Yargısız, sürdürülebilir, bilimsel" },
          ].map((c) => (
            <div key={c.title} className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <c.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{c.title}</p>
                  <p className="text-sm text-muted-foreground">{c.text}</p>
                </div>
              </div>
            </div>
          ))}
        </aside>
      </section>

      <CertificatesShowcase />

      <section className="border-t border-border bg-muted/30">
        <div className="container mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold text-foreground md:text-3xl">
            Birlikte çalışmak ister misiniz?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
            İlk görüşme için randevu oluşturun, sizinle tanışalım.
          </p>
          <Button asChild className="mt-5 bg-brand text-brand-foreground hover:bg-brand/90">
            <Link to="/randevu">Randevu Al</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
