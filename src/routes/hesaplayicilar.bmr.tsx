import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/bmr")({
  head: () => ({
    meta: [
      { title: `BMR Hesaplayıcı (Bazal Metabolizma) — ${siteConfig.name}` },
      { name: "description", content: "Mifflin-St Jeor formülü ile bazal metabolizma hızınızı (BMR) hesaplayın. Ücretsiz, bilimsel." },
      { property: "og:title", content: `BMR Hesaplayıcı — ${siteConfig.name}` },
      { property: "og:description", content: "Mifflin-St Jeor formülü ile BMR hesaplama." },
    ],
  }),
  component: BMRCalc,
});

export function calcBMR(gender: "male" | "female", age: number, heightCm: number, weightKg: number) {
  // Mifflin-St Jeor
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return gender === "male" ? base + 5 : base - 161;
}

function BMRCalc() {
  const [gender, setGender] = useState<"male" | "female">("female");
  const [age, setAge] = useState("");
  const [h, setH] = useState("");
  const [w, setW] = useState("");

  const bmr = useMemo(() => {
    const a = parseFloat(age), hh = parseFloat(h), ww = parseFloat(w);
    if (!a || !hh || !ww) return null;
    return Math.round(calcBMR(gender, a, hh, ww));
  }, [gender, age, h, w]);

  return (
    <>
      <PageHeader eyebrow="Hesaplayıcı" title="BMR — Bazal Metabolizma" description="Vücudunuzun dinlenme halinde harcadığı enerji (Mifflin-St Jeor)." />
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
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="age">Yaş</Label>
                <Input id="age" type="number" value={age} onChange={(e) => setAge(e.target.value)} placeholder="30" />
              </div>
              <div>
                <Label htmlFor="h">Boy (cm)</Label>
                <Input id="h" type="number" value={h} onChange={(e) => setH(e.target.value)} placeholder="170" />
              </div>
              <div>
                <Label htmlFor="w">Kilo (kg)</Label>
                <Input id="w" type="number" value={w} onChange={(e) => setW(e.target.value)} placeholder="65" />
              </div>
            </div>
          </div>

          {bmr != null && (
            <div className="mt-6 rounded-xl border border-border bg-brand-soft/40 p-6 text-center">
              <p className="text-sm text-muted-foreground">Bazal Metabolizma Hızınız</p>
              <p className="mt-1 text-5xl font-bold text-foreground">{bmr}</p>
              <p className="mt-1 text-sm text-muted-foreground">kcal / gün (dinlenme)</p>
            </div>
          )}

          <div className="mt-8 flex flex-col items-center gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
            <p className="text-sm text-muted-foreground">Aktif kalori ihtiyacı için TDEE hesaplayıcısına bakın.</p>
            <Button asChild variant="outline">
              <Link to="/hesaplayicilar/kalori">Günlük Kalori →</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
