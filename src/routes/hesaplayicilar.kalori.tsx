import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { calcBMR } from "./hesaplayicilar.bmr";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/hesaplayicilar/kalori")({
  head: () => ({
    meta: [
      { title: `Günlük Kalori İhtiyacı (TDEE) — ${siteConfig.name}` },
      { name: "description", content: "Aktivite seviyenize göre günlük toplam kalori ihtiyacınızı (TDEE) hesaplayın." },
      { property: "og:title", content: `Günlük Kalori İhtiyacı — ${siteConfig.name}` },
      { property: "og:description", content: "TDEE — toplam günlük enerji harcaması hesaplayıcısı." },
    ],
  }),
  component: TDEECalc,
});

const FACTORS: Record<string, number> = {
  sedanter: 1.2,
  hafif: 1.375,
  orta: 1.55,
  cok: 1.725,
  sporcu: 1.9,
};

function TDEECalc() {
  const [gender, setGender] = useState<"male" | "female">("female");
  const [age, setAge] = useState("");
  const [h, setH] = useState("");
  const [w, setW] = useState("");
  const [act, setAct] = useState("orta");

  const result = useMemo(() => {
    const a = parseFloat(age), hh = parseFloat(h), ww = parseFloat(w);
    if (!a || !hh || !ww) return null;
    const bmr = calcBMR(gender, a, hh, ww);
    const tdee = Math.round(bmr * (FACTORS[act] ?? 1.2));
    return { bmr: Math.round(bmr), tdee };
  }, [gender, age, h, w, act]);

  return (
    <>
      <PageHeader eyebrow="Hesaplayıcı" title="Günlük Kalori İhtiyacı" description="TDEE — Toplam Günlük Enerji Harcaması" />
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
              <div><Label htmlFor="age">Yaş</Label><Input id="age" type="number" value={age} onChange={(e) => setAge(e.target.value)} /></div>
              <div><Label htmlFor="h">Boy (cm)</Label><Input id="h" type="number" value={h} onChange={(e) => setH(e.target.value)} /></div>
              <div><Label htmlFor="w">Kilo (kg)</Label><Input id="w" type="number" value={w} onChange={(e) => setW(e.target.value)} /></div>
            </div>
            <div>
              <Label>Aktivite seviyesi</Label>
              <Select value={act} onValueChange={setAct}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sedanter">Hareketsiz (×1.2)</SelectItem>
                  <SelectItem value="hafif">Hafif (×1.375)</SelectItem>
                  <SelectItem value="orta">Orta (×1.55)</SelectItem>
                  <SelectItem value="cok">Çok aktif (×1.725)</SelectItem>
                  <SelectItem value="sporcu">Sporcu (×1.9)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {result && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
                <p className="text-xs text-muted-foreground">BMR</p>
                <p className="mt-1 text-3xl font-bold">{result.bmr}</p>
                <p className="text-xs text-muted-foreground">kcal/gün</p>
              </div>
              <div className="rounded-xl border border-border bg-brand-soft/40 p-5 text-center">
                <p className="text-xs text-muted-foreground">TDEE</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{result.tdee}</p>
                <p className="text-xs text-brand">kcal/gün</p>
              </div>
              <div className="rounded-xl border border-border p-4 text-sm sm:col-span-2">
                <p className="font-semibold text-foreground">Hızlı hedefler</p>
                <ul className="mt-2 grid gap-1 text-muted-foreground sm:grid-cols-3">
                  <li>Kilo vermek: <strong className="text-foreground">{result.tdee - 500}</strong> kcal</li>
                  <li>Korumak: <strong className="text-foreground">{result.tdee}</strong> kcal</li>
                  <li>Kilo almak: <strong className="text-foreground">{result.tdee + 300}</strong> kcal</li>
                </ul>
              </div>
            </div>
          )}

          <div className="mt-8 flex justify-end border-t border-border pt-6">
            <Button asChild variant="outline"><Link to="/hesaplayicilar/makro">Makro Dağılımı →</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}
