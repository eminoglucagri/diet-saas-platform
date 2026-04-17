import { createFileRoute } from "@tanstack/react-router";
import { Calendar } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: `Blog — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "Beslenme, sağlıklı yaşam ve diyet üzerine bilimsel temelli yazılar.",
      },
      { property: "og:title", content: `Blog — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "Beslenme ve sağlıklı yaşam üzerine yazılar.",
      },
    ],
  }),
  component: BlogPage,
});

function BlogPage() {
  return (
    <>
      <PageHeader
        eyebrow="Blog"
        title="Beslenme & sağlıklı yaşam"
        description="Bilimsel kaynaklara dayalı, anlaşılır ve uygulanabilir içerikler. Yakında ilk yazılar burada olacak."
      />

      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
            <Calendar className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-foreground">
            Çok yakında burada olacak
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Blog modülü yönetim panelinden içerik girilebilecek şekilde geliştirme
            sürecinde. İlk yazılar yayınlandığında burada listelenecek.
          </p>
        </div>
      </section>
    </>
  );
}
