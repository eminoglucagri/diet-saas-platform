import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/kvkk")({
  head: () => ({
    meta: [
      { title: `KVKK Aydınlatma Metni — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında aydınlatma metni.",
      },
      { property: "og:title", content: `KVKK Aydınlatma Metni — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "6698 sayılı KVKK aydınlatma metni.",
      },
    ],
  }),
  component: KvkkPage,
});

function KvkkPage() {
  return (
    <>
      <PageHeader
        eyebrow="Yasal"
        title="KVKK Aydınlatma Metni"
        description="6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında bilgilendirme."
      />

      <section className="container mx-auto max-w-3xl px-4 py-16 md:py-20">
        <article className="prose prose-slate max-w-none text-foreground space-y-5 text-sm leading-relaxed">
          <h2 className="text-xl font-semibold text-foreground">1. Veri Sorumlusu</h2>
          <p>
            6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca veri
            sorumlusu sıfatıyla {siteConfig.legal.fullName} ({siteConfig.legal.title})
            tarafından, kişisel verileriniz aşağıda açıklanan kapsamda işlenmektedir.
          </p>

          <h2 className="text-xl font-semibold text-foreground">2. İşlenen Kişisel Veriler</h2>
          <ul className="list-disc pl-5">
            <li>Kimlik bilgileri (ad, soyad)</li>
            <li>İletişim bilgileri (telefon, e-posta, adres)</li>
            <li>Sağlık bilgileri (boy, kilo, ölçümler, anamnez, varsa tahlil sonuçları)</li>
            <li>Randevu ve görüşme kayıtları</li>
            <li>Site kullanımına ilişkin teknik veriler (IP, tarayıcı, çerez bilgileri)</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground">3. İşleme Amaçları</h2>
          <ul className="list-disc pl-5">
            <li>Beslenme danışmanlığı hizmetinin yürütülmesi ve takibi</li>
            <li>Randevu organizasyonu ve iletişim faaliyetleri</li>
            <li>Yasal yükümlülüklerin yerine getirilmesi</li>
            <li>Hizmet kalitesinin iyileştirilmesi ve istatistiksel analiz</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground">4. Hukuki Sebepler</h2>
          <p>
            Kişisel verileriniz; sözleşmenin kurulması ve ifası, kanunlarda açıkça
            öngörülmesi, hukuki yükümlülüğün yerine getirilmesi, meşru menfaat ve özel
            nitelikli veriler bakımından <strong>açık rızanız</strong> hukuki sebeplerine
            dayalı olarak işlenmektedir.
          </p>

          <h2 className="text-xl font-semibold text-foreground">5. Aktarım</h2>
          <p>
            Kişisel verileriniz, yasal zorunluluk halleri haricinde üçüncü kişilerle
            paylaşılmaz. Hizmet sağlayıcılarımızla (ör. iletişim, barındırma) yalnızca
            hizmetin gerektirdiği ölçüde ve gerekli güvenlik önlemleri alınarak
            paylaşılabilir.
          </p>

          <h2 className="text-xl font-semibold text-foreground">6. Saklama Süresi</h2>
          <p>
            Verileriniz, hizmetin gerektirdiği süre ve ilgili mevzuatta öngörülen zamanaşımı
            süreleri boyunca saklanır; süre sonunda silinir, yok edilir veya anonim hale
            getirilir.
          </p>

          <h2 className="text-xl font-semibold text-foreground">7. Haklarınız</h2>
          <p>KVKK madde 11 uyarınca aşağıdaki haklara sahipsiniz:</p>
          <ul className="list-disc pl-5">
            <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
            <li>İşlenmişse bilgi talep etme</li>
            <li>İşlenme amacını ve uygun kullanılıp kullanılmadığını öğrenme</li>
            <li>Düzeltme, silme veya yok etme talep etme</li>
            <li>İşlemenin sınırlandırılmasını talep etme</li>
            <li>Otomatik sistemler ile yapılan analizlere itiraz etme</li>
            <li>Kanuna aykırı işleme nedeniyle uğranılan zararın giderilmesini talep etme</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground">8. İletişim</h2>
          <p>
            Başvurularınızı{" "}
            <a className="text-brand underline" href={`mailto:${siteConfig.email}`}>
              {siteConfig.email}
            </a>{" "}
            adresine iletebilirsiniz.
          </p>

          <p className="text-xs text-muted-foreground">
            Bu metin bilgilendirme amaçlıdır ve hukuki danışmanlık niteliği taşımaz. Sitenizin
            faaliyetlerine göre içeriğin bir avukat eşliğinde özelleştirilmesi tavsiye edilir.
          </p>
        </article>
      </section>
    </>
  );
}
