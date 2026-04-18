import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/makro")({
  head: () => ({
    meta: [
      { title: `Makro Dağılımı Hesaplayıcı — ${siteConfig.name}` },
      { name: "description", content: "Günlük kalorinize göre protein, karbonhidrat ve yağ (makro) dağılımınızı hesaplayın." },
      { property: "og:title", content: `Makro Hesaplayıcı — ${siteConfig.name}` },
      { property: "og:description", content: "Protein, karbonhidrat ve yağ makro dağılımı." },
    ],
  }),
  component: MacroCalc,
});

const SPLITS: Record<string, { p: number; c: number; f: number; label: string }> = {
  dengeli: { p: 25, c: 50, f: 25, label: "Dengeli (25/50/25)" },
  dusuk_karb: { p: 30, c: 30, f: 40, label: "Düşük karbonhidrat (30/30/40)" },
  yuksek_protein: { p: 40, c: 35, f: 25, label: "Yüksek protein (40/35/25)" },
  keto: { p: 20, c: 10, f: 70, label: "Ketojenik (20/10/70)" },
};

function MacroCalc() {
  const [cal, setCal] = useState("");
  const [split, setSplit] = useState("dengeli");
  const r = useMemo(() => {
    const c = parseFloat(cal);
    if (!c) return null;
    const s = SPLITS[split];
    return {
      protein_g: Math.round((c * s.p / 100) / 4),
      carbs_g: Math.round((c * s.c / 100) / 4),
      fat_g: Math.round((c * s.f / 100) / 9),
      pct: s,
    };
  }, [cal, split]);

  return (
    <>
      <PageHeader eyebrow="Hesaplayıcı" title="Makro Dağılımı" description="Günlük kalori hedefinize göre protein/karb/yağ önerisi." />
      <section className="container mx-auto max-w-2xl px-4 py-12">
        <Link to="/hesaplayicilar" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> Tüm hesaplayıcılar
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="cal">Günlük kalori (kcal)</Label>
              <Input id="cal" type="number" value={cal} onChange={(e) => setCal(e.target.value)} placeholder="2000" />
            </div>
            <div>
              <Label>Diyet tercihi</Label>
              <Select value={split} onValueChange={setSplit}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SPLITS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {r && (
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-card p-5 text-center">
                <p className="text-xs text-muted-foreground">Protein ({r.pct.p}%)</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{r.protein_g}g</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5 text-center">
                <p className="text-xs text-muted-foreground">Karbonhidrat ({r.pct.c}%)</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{r.carbs_g}g</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5 text-center">
                <p className="text-xs text-muted-foreground">Yağ ({r.pct.f}%)</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{r.fat_g}g</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
