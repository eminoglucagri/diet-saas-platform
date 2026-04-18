import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/bki")({
  head: () => ({
    meta: [
      { title: `BKİ Hesaplayıcı (Vücut Kitle İndeksi) — ${siteConfig.name}` },
      { name: "description", content: "Boy ve kilonuzu girerek Vücut Kitle İndeksinizi (BKİ) hesaplayın. DSÖ kategorileriyle değerlendirme." },
      { property: "og:title", content: `BKİ Hesaplayıcı — ${siteConfig.name}` },
      { property: "og:description", content: "DSÖ kategorileriyle ücretsiz BKİ hesaplama." },
    ],
  }),
  component: BMICalc,
});

function category(b: number) {
  if (b < 18.5) return { label: "Düşük kilo", color: "text-amber-600" };
  if (b < 25) return { label: "Normal", color: "text-emerald-600" };
  if (b < 30) return { label: "Fazla kilo", color: "text-orange-600" };
  if (b < 35) return { label: "Obezite (sınıf I)", color: "text-red-600" };
  if (b < 40) return { label: "Obezite (sınıf II)", color: "text-red-700" };
  return { label: "Obezite (sınıf III)", color: "text-red-800" };
}

function BMICalc() {
  const [h, setH] = useState("");
  const [w, setW] = useState("");
  const bmi = useMemo(() => {
    const hh = parseFloat(h);
    const ww = parseFloat(w);
    if (!hh || !ww) return null;
    return +(ww / Math.pow(hh / 100, 2)).toFixed(1);
  }, [h, w]);
  const cat = bmi != null ? category(bmi) : null;

  return (
    <>
      <PageHeader eyebrow="Hesaplayıcı" title="BKİ Hesaplayıcı" description="Vücut Kitle İndeksi = Kilo (kg) ÷ Boy² (m)" />
      <section className="container mx-auto max-w-2xl px-4 py-12">
        <Link to="/hesaplayicilar" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> Tüm hesaplayıcılar
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="h">Boy (cm)</Label>
              <Input id="h" type="number" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} placeholder="170" />
            </div>
            <div>
              <Label htmlFor="w">Kilo (kg)</Label>
              <Input id="w" type="number" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value)} placeholder="70" />
            </div>
          </div>

          {bmi != null && cat && (
            <div className="mt-6 rounded-xl border border-border bg-brand-soft/40 p-6 text-center">
              <p className="text-sm text-muted-foreground">BKİ değeriniz</p>
              <p className="mt-1 text-5xl font-bold text-foreground">{bmi}</p>
              <p className={`mt-2 text-lg font-semibold ${cat.color}`}>{cat.label}</p>
            </div>
          )}

          <div className="mt-8 grid gap-2 text-sm">
            <h3 className="text-base font-semibold">DSÖ Kategorileri</h3>
            <ul className="grid gap-1 text-muted-foreground">
              <li>• &lt; 18.5 — Düşük kilo</li>
              <li>• 18.5 – 24.9 — Normal</li>
              <li>• 25 – 29.9 — Fazla kilo</li>
              <li>• ≥ 30 — Obezite</li>
            </ul>
          </div>

          <div className="mt-8 flex flex-col items-center gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
            <p className="text-sm text-muted-foreground">Kişisel beslenme planı için diyetisyene danışın.</p>
            <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
              <Link to="/on-degerlendirme">Ücretsiz Değerlendirme</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
