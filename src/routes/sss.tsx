import { createFileRoute } from "@tanstack/react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

const FAQS = [
  {
    q: "İlk görüşme nasıl gerçekleşiyor?",
    a: "İlk görüşmede beslenme alışkanlıklarınız, sağlık geçmişiniz, hedefleriniz ve yaşam tarzınız detaylı şekilde değerlendirilir. Antropometrik ölçümler alınır ve size özel bir yol haritası çizilir. Görüşme yaklaşık 60 dakika sürer.",
  },
  {
    q: "Online görüşme yapıyor musunuz?",
    a: "Evet. Türkiye ve yurtdışındaki danışanlarımıza Google Meet üzerinden online görüşme imkânı sunuyoruz. Online görüşme öncesi tartı, mezura ve gerekli ölçümler için yönlendirme yapılır.",
  },
  {
    q: "Diyet listesi ne kadar sürede hazırlanıyor?",
    a: "İlk görüşmenizden sonra 24-48 saat içinde size özel hazırlanan beslenme planınız WhatsApp veya e-posta ile iletilir.",
  },
  {
    q: "Diyet süresince destek alabiliyor muyum?",
    a: "Kesinlikle. Tüm danışanlarımıza WhatsApp üzerinden mesaj desteği ve haftalık takip görüşmesi sunuyoruz. Sorularınızı dilediğiniz zaman iletebilirsiniz.",
  },
  {
    q: "Hangi durumlarda diyetisyene başvurmalıyım?",
    a: "Kilo verme/alma, hamilelik ve emzirme dönemi, diyabet, PCOS, insülin direnci, tiroid hastalıkları, sporcu beslenmesi, çocuk beslenmesi, vegan/vejetaryen geçiş gibi pek çok durumda profesyonel diyetisyen desteği almanız önerilir.",
  },
  {
    q: "Sadece diyet listesi alabilir miyim?",
    a: "Sürdürülebilir sonuçlar için tek seferlik liste yerine takipli süreçler önerilir. Ancak özel durumlarda tek seferlik plan da hazırlanabilir; iletişim sayfasından detayları öğrenebilirsiniz.",
  },
  {
    q: "Ücretler nedir? Ödeme nasıl yapılıyor?",
    a: "Paket ve ücret detayları için iletişim sayfası veya WhatsApp üzerinden bilgi alabilirsiniz. Havale/EFT ile ödeme kabul edilmektedir.",
  },
  {
    q: "Çocuğumu da getirebilir miyim?",
    a: "Çocuk ve ergen beslenmesi alanında danışmanlık veriyoruz. 0-18 yaş arası çocuklarınızın beslenme planlaması için randevu alabilirsiniz.",
  },
];

export const Route = createFileRoute("/sss")({
  head: () => {
    const faqJsonLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    };
    return {
      meta: [
        { title: `Sıkça Sorulan Sorular — ${siteConfig.name}` },
        {
          name: "description",
          content:
            "Diyetisyen randevu süreci, online görüşme, diyet planı, takip ve ücretler hakkında sıkça sorulan sorular.",
        },
        { property: "og:title", content: `Sıkça Sorulan Sorular — ${siteConfig.name}` },
        { property: "og:description", content: "Diyetisyenlik süreci hakkında merak edilenler." },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(faqJsonLd),
        },
      ],
    };
  },
  component: FaqPage,
});

function FaqPage() {
  return (
    <>
      <PageHeader
        eyebrow="Yardım"
        title="Sıkça Sorulan Sorular"
        description="Aklınıza takılan soruların cevaplarını burada bulabilirsiniz."
      />
      <section className="container mx-auto max-w-3xl px-4 py-12">
        <Accordion type="single" collapsible className="rounded-2xl border border-border bg-card px-6">
          {FAQS.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-border">
              <AccordionTrigger className="text-left text-base font-medium">{f.q}</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Sorunuzu burada bulamadınız mı? <a href="/iletisim" className="text-brand hover:underline">Bize ulaşın</a>.
        </p>
      </section>
    </>
  );
}
