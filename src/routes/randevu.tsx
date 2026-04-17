import { createFileRoute } from "@tanstack/react-router";
import { Calendar as CalendarIcon, Video, MapPin } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";
import { AppointmentForm } from "@/components/site/AppointmentForm";

export const Route = createFileRoute("/randevu")({
  head: () => ({
    meta: [
      { title: `Randevu — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "Online veya yüz yüze beslenme danışmanlığı için randevu talebinde bulunun.",
      },
      { property: "og:title", content: `Randevu — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "Online veya yüz yüze randevu talebi.",
      },
    ],
  }),
  component: AppointmentPage,
});

function AppointmentPage() {
  return (
    <>
      <PageHeader
        eyebrow="Randevu"
        title="Randevu talebi oluşturun"
        description="Talebiniz onaylandıktan sonra size dönüş yapılacaktır."
      />

      <section className="container mx-auto grid gap-10 px-4 py-16 md:grid-cols-[1fr_1.2fr] md:py-20">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <Video className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">Online görüşme</p>
                <p className="text-sm text-muted-foreground">
                  Görüntülü görüşme bağlantısı e-posta ile iletilir.
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">Yüz yüze görüşme</p>
                <p className="text-sm text-muted-foreground">{siteConfig.address}</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <CalendarIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">Çalışma saatleri</p>
                <p className="text-sm text-muted-foreground">
                  {siteConfig.workingHours}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <h2 className="text-xl font-semibold text-foreground">Randevu bilgileri</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Aşağıdaki formu doldurun, talebinizi alır almaz dönüş yaparız.
          </p>
          <div className="mt-5">
            <AppointmentForm />
          </div>
        </div>
      </section>
    </>
  );
}
