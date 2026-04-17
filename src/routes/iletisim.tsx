import { createFileRoute } from "@tanstack/react-router";
import { Mail, Phone, MapPin, Clock } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";
import { ContactForm } from "@/components/site/ContactForm";

export const Route = createFileRoute("/iletisim")({
  head: () => ({
    meta: [
      { title: `İletişim — ${siteConfig.name}` },
      {
        name: "description",
        content: `${siteConfig.name} ile iletişime geçin. Telefon, e-posta, adres ve iletişim formu.`,
      },
      { property: "og:title", content: `İletişim — ${siteConfig.name}` },
      {
        property: "og:description",
        content: `${siteConfig.name} ile iletişime geçin.`,
      },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="İletişim"
        title="Bize ulaşın"
        description="Sorularınız ve randevu talepleriniz için bize ulaşabilirsiniz."
      />

      <section className="container mx-auto grid gap-10 px-4 py-16 md:grid-cols-2 md:py-20">
        <div className="space-y-5">
          {[
            { icon: Phone, title: "Telefon", text: siteConfig.phone },
            { icon: Mail, title: "E-posta", text: siteConfig.email },
            { icon: MapPin, title: "Adres", text: siteConfig.address },
            { icon: Clock, title: "Çalışma Saatleri", text: siteConfig.workingHours },
          ].map((c) => (
            <div
              key={c.title}
              className="flex items-start gap-4 rounded-xl border border-border bg-card p-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <c.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{c.title}</p>
                <p className="text-sm text-muted-foreground">{c.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <h2 className="text-xl font-semibold text-foreground">İletişim formu</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Mesajınızı bırakın, en kısa sürede dönüş yapalım.
          </p>
          <div className="mt-5">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
