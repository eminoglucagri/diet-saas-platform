import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/cerez-politikasi")({
  head: () => ({
    meta: [
      { title: `Çerez Politikası — ${siteConfig.name}` },
      {
        name: "description",
        content: "Sitemizde kullanılan çerezler ve tercih yönetimi hakkında bilgi.",
      },
      { property: "og:title", content: `Çerez Politikası — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "Sitemizde kullanılan çerezler hakkında bilgi.",
      },
    ],
  }),
  component: CookiePolicyPage,
});

function CookiePolicyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Yasal"
        title="Çerez Politikası"
        description="Sitemizde kullanılan çerez türleri, amaçları ve tercihlerinizi nasıl yönetebileceğiniz."
      />

      <section className="container mx-auto max-w-3xl px-4 py-16 md:py-20">
        <article className="space-y-5 text-sm leading-relaxed text-foreground">
          <h2 className="text-xl font-semibold">1. Çerez nedir?</h2>
          <p>
            Çerezler, ziyaret ettiğiniz web siteleri tarafından tarayıcınıza yerleştirilen
            küçük metin dosyalarıdır. Sitenin doğru çalışması, tercihlerinizin
            hatırlanması ve kullanım istatistiklerinin tutulması için kullanılır.
          </p>

          <h2 className="text-xl font-semibold">2. Kullandığımız çerez türleri</h2>
          <ul className="list-disc pl-5">
            <li>
              <strong>Zorunlu çerezler:</strong> Sitenin temel işlevleri için gereklidir,
              kapatılamaz.
            </li>
            <li>
              <strong>Analitik çerezler:</strong> Ziyaretçi davranışlarını anonim olarak
              ölçer; siteyi geliştirmemize yardımcı olur. Onayınızla aktif olur.
            </li>
            <li>
              <strong>Pazarlama çerezleri:</strong> İçerik ve reklamların
              kişiselleştirilmesi için kullanılır. Onayınızla aktif olur.
            </li>
          </ul>

          <h2 className="text-xl font-semibold">3. Tercihlerinizi yönetme</h2>
          <p>
            Sayfanın altındaki çerez bandı üzerinden tüm çerezleri kabul edebilir, sadece
            zorunlu çerezleri tercih edebilir veya kategorileri ayrı ayrı yönetebilirsiniz.
            Tercihleriniz tarayıcınızda saklanır; tarayıcı verilerini sildiğinizde tercihler
            sıfırlanır ve banner yeniden görüntülenir.
          </p>
          <p>
            Tarayıcı ayarlarınızdan da çerezleri tamamen engelleyebilirsiniz; ancak bu
            durumda sitenin bazı bölümleri düzgün çalışmayabilir.
          </p>

          <h2 className="text-xl font-semibold">4. İletişim</h2>
          <p>
            Çerez politikamız hakkında sorularınız için{" "}
            <a className="text-brand underline" href={`mailto:${siteConfig.email}`}>
              {siteConfig.email}
            </a>{" "}
            adresine yazabilirsiniz.
          </p>
        </article>
      </section>
    </>
  );
}
