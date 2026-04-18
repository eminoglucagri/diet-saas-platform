import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/ideal-kilo")({
  head: () => ({
    meta: [
      { title: `İdeal Kilo Hesaplayıcı — ${siteConfig.name}` },
      { name: "description", content: "Boy ve cinsiyetinize göre ideal kilo aralığınızı (Devine, Robinson, BKİ) hesaplayın." },
      { property: "og:title", content: `İdeal Kilo Hesaplayıcı — ${siteConfig.name}` },
      { property: "og:description", content: "Boy ve cinsiyete göre ideal kilo aralığı." },
    ],
  }),
  component: IdealCalc,
});

function IdealCalc() {
  const [gender, setGender] = useState<"male" | "female">("female");
  const [h, setH] = useState("");

  const r = useMemo(() => {
    const hh = parseFloat(h);
    if (!hh) return null;
    const inchesOver5ft = Math.max(0, (hh - 152.4) / 2.54);
    const devine = (gender === "male" ? 50 : 45.5) + 2.3 * inchesOver5ft;
    const robinson = (gender === "male" ? 52 : 49) + 1.9 * inchesOver5ft;
    const m = hh / 100;
    const bmiLow = +(18.5 * m * m).toFixed(1);
    const bmiHigh = +(24.9 * m * m).toFixed(1);
    return {
      devine: +devine.toFixed(1),
      robinson: +robinson.toFixed(1),
      bmiLow,
      bmiHigh,
    };
  }, [gender, h]);

  return (
    <>
      <PageHeader eyebrow="Hesaplayıcı" title="İdeal Kilo" description="Birden fazla bilimsel formülle ideal kilo aralığınız." />
      <section className="container mx-auto max-w-2xl px-4 py-12">
        <Link to="/hesaplayicilar" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> Tüm hesaplayıcılar
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <div className="space-y-4">
            <div>
              <Label className="mb-2 block">Cinsiyet</Label>
              <RadioGroup value={gender} onValueChange={(v) => setGender(v as "male" | "female")} className="flex gap-4">
                <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="female" /> Kadın</label>
                <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="male" /> Erkek</label>
              </RadioGroup>
            </div>
            <div>
              <Label htmlFor="h">Boy (cm)</Label>
              <Input id="h" type="number" value={h} onChange={(e) => setH(e.target.value)} placeholder="170" />
            </div>
          </div>

          {r && (
            <div className="mt-6 space-y-3">
              <div className="rounded-xl border border-border bg-brand-soft/40 p-5 text-center">
                <p className="text-xs text-muted-foreground">BKİ aralığı (en güvenilir)</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{r.bmiLow} – {r.bmiHigh} kg</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border p-4 text-center">
                  <p className="text-xs text-muted-foreground">Devine formülü</p>
                  <p className="mt-1 text-2xl font-semibold">{r.devine} kg</p>
                </div>
                <div className="rounded-xl border border-border p-4 text-center">
                  <p className="text-xs text-muted-foreground">Robinson formülü</p>
                  <p className="mt-1 text-2xl font-semibold">{r.robinson} kg</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
