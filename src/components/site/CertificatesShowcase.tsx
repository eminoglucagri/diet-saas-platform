import { useEffect, useState } from "react";
import { Award, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Cert = {
  id: string;
  name: string;
  institution: string | null;
  year: number | null;
  image_url: string | null;
  description: string | null;
};

export function CertificatesShowcase() {
  const [items, setItems] = useState<Cert[]>([]);
  const [open, setOpen] = useState<Cert | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("certificates")
        .select("id,name,institution,year,image_url,description")
        .eq("is_visible", true)
        .order("display_order", { ascending: true });
      setItems(data ?? []);
    })();
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="border-t border-border bg-muted/20">
      <div className="container mx-auto px-4 py-12 md:py-16">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-2xl font-bold text-foreground">Sertifikalar & Eğitimler</h2>
            <p className="text-sm text-muted-foreground">Sürekli öğrenme, sürekli gelişim.</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpen(c)}
              className="group overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-md"
            >
              {c.image_url ? (
                <img
                  src={c.image_url}
                  alt={c.name}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-muted">
                  <Award className="h-10 w-10 text-muted-foreground" />
                </div>
              )}
              <div className="p-3">
                <p className="text-sm font-semibold leading-tight">{c.name}</p>
                {c.institution && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {c.institution}{c.year ? ` · ${c.year}` : ""}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
            {open.image_url && (
              <img src={open.image_url} alt={open.name} className="max-h-[70vh] w-full object-contain" />
            )}
            <div className="border-t border-border p-5">
              <h3 className="text-lg font-semibold">{open.name}</h3>
              {open.institution && (
                <p className="text-sm text-muted-foreground">
                  {open.institution}{open.year ? ` · ${open.year}` : ""}
                </p>
              )}
              {open.description && <p className="mt-2 text-sm">{open.description}</p>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
