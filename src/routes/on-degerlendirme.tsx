import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { siteConfig } from "@/config/site";
import { toast } from "sonner";

export const Route = createFileRoute("/on-degerlendirme")({
  head: () => ({
    meta: [
      { title: `Ücretsiz Ön Değerlendirme — ${siteConfig.name}` },
      {
        name: "description",
        content:
          "Beslenme alışkanlıklarınız ve hedefleriniz için ücretsiz ön değerlendirme. Sonucu e-posta ile alın, size özel öneriler sunalım.",
      },
      { property: "og:title", content: `Ücretsiz Ön Değerlendirme — ${siteConfig.name}` },
      {
        property: "og:description",
        content: "1 dakikada profilinizi tanıyalım, size en uygun yaklaşımı önerelim.",
      },
    ],
  }),
  component: AssessmentPage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Ad soyad gerekli").max(200),
  email: z.string().trim().email("Geçerli e-posta giriniz").max(320),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  age: z.coerce.number().int().min(10).max(100).optional(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  height_cm: z.coerce.number().min(80).max(260).optional(),
  weight_kg: z.coerce.number().min(25).max(400).optional(),
  goal: z.string().max(200).optional(),
  activity_level: z.string().max(50).optional(),
  health_conditions: z.array(z.string()).max(20).optional(),
  allergies: z.array(z.string()).max(20).optional(),
  notes: z.string().max(2000).optional(),
  kvkk_consent: z.literal(true, { errorMap: () => ({ message: "Devam için KVKK onayı zorunludur" }) }),
});

const HEALTH = [
  "Diyabet",
  "Hipertansiyon",
  "Tiroid",
  "PCOS",
  "Reflü/Gastrit",
  "Hamilelik",
  "Kolesterol",
];
const ALLERGIES = ["Gluten", "Laktoz", "Yumurta", "Fındık/Ceviz", "Deniz ürünü", "Soya"];

type FormState = {
  full_name: string;
  email: string;
  phone: string;
  age: string;
  gender: "" | "male" | "female" | "other" | "prefer_not_to_say";
  height_cm: string;
  weight_kg: string;
  goal: string;
  activity_level: string;
  health_conditions: string[];
  allergies: string[];
  notes: string;
  kvkk_consent: boolean;
};

const initial: FormState = {
  full_name: "",
  email: "",
  phone: "",
  age: "",
  gender: "",
  height_cm: "",
  weight_kg: "",
  goal: "",
  activity_level: "",
  health_conditions: [],
  allergies: [],
  notes: "",
  kvkk_consent: false,
};

function AssessmentPage() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initial);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const bmi = useMemo(() => {
    const h = parseFloat(form.height_cm);
    const w = parseFloat(form.weight_kg);
    if (!h || !w) return null;
    const m = h / 100;
    return +(w / (m * m)).toFixed(1);
  }, [form.height_cm, form.weight_kg]);

  const bmiLabel = bmi == null
    ? null
    : bmi < 18.5 ? "Düşük kilo"
      : bmi < 25 ? "Normal"
        : bmi < 30 ? "Fazla kilo"
          : "Obezite";

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((s) => ({ ...s, [k]: v }));

  const toggleArr = (k: "health_conditions" | "allergies", val: string) =>
    setForm((s) => ({
      ...s,
      [k]: s[k].includes(val) ? s[k].filter((x) => x !== val) : [...s[k], val],
    }));

  async function submit() {
    const parsed = schema.safeParse({
      ...form,
      gender: form.gender || undefined,
      phone: form.phone || undefined,
      age: form.age ? Number(form.age) : undefined,
      height_cm: form.height_cm ? Number(form.height_cm) : undefined,
      weight_kg: form.weight_kg ? Number(form.weight_kg) : undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message ?? "Lütfen formu kontrol edin");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("assessment_submissions").insert({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone ?? null,
      age: parsed.data.age ?? null,
      gender: parsed.data.gender ?? null,
      height_cm: parsed.data.height_cm ?? null,
      weight_kg: parsed.data.weight_kg ?? null,
      goal: parsed.data.goal ?? null,
      activity_level: parsed.data.activity_level ?? null,
      health_conditions: parsed.data.health_conditions ?? [],
      allergies: parsed.data.allergies ?? [],
      notes: parsed.data.notes ?? null,
      kvkk_consent: true,
    });
    setSubmitting(false);
    if (error) {
      toast.error("Gönderilemedi: " + error.message);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <>
        <PageHeader
          eyebrow="Ön değerlendirme"
          title="Teşekkürler!"
          description="Bilgileriniz alındı. En kısa sürede e-posta yoluyla sizinle iletişime geçeceğiz."
        />
        <section className="container mx-auto max-w-2xl px-4 py-12">
          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-brand" />
            <h2 className="mt-4 text-2xl font-bold">Başvurunuz alındı</h2>
            <p className="mt-2 text-muted-foreground">
              {form.full_name}, profilinize göz atıp size özel önerilerle döneceğiz.
            </p>
            {bmi != null && (
              <div className="mx-auto mt-6 max-w-sm rounded-xl border border-border bg-muted/40 p-5 text-left">
                <p className="text-sm text-muted-foreground">Hızlı bilgi: BKİ</p>
                <p className="mt-1 text-3xl font-bold text-foreground">{bmi}</p>
                <p className="text-sm text-brand">{bmiLabel}</p>
              </div>
            )}
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
                <Link to="/randevu">Randevu Al</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/hesaplayicilar">Hesaplayıcıları Dene</Link>
              </Button>
            </div>
          </div>
        </section>
      </>
    );
  }

  const steps = [
    "Kişisel Bilgi",
    "Vücut Ölçüleri",
    "Hedef & Yaşam",
    "Sağlık & Onay",
  ];

  return (
    <>
      <PageHeader
        eyebrow="1 dakikada"
        title="Ücretsiz Ön Değerlendirme"
        description="Beslenme alışkanlıklarınızı ve hedeflerinizi tanıyalım. Tamamen ücretsiz, sonuç e-postanıza gönderilir."
      />

      <section className="container mx-auto max-w-3xl px-4 py-12">
        {/* Progress */}
        <ol className="mb-8 grid grid-cols-4 gap-2">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-col items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                  i <= step
                    ? "bg-brand text-brand-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </div>
              <span className="hidden text-xs text-muted-foreground sm:block">{s}</span>
            </li>
          ))}
        </ol>

        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Sizi nasıl tanıyalım?</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="full_name">Ad Soyad *</Label>
                  <Input id="full_name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="email">E-posta *</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="phone">Telefon (opsiyonel)</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="age">Yaş</Label>
                  <Input id="age" type="number" value={form.age} onChange={(e) => set("age", e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Cinsiyet</Label>
                <RadioGroup
                  className="mt-2 flex flex-wrap gap-4"
                  value={form.gender}
                  onValueChange={(v) => set("gender", v as FormState["gender"])}
                >
                  {[
                    { v: "female", l: "Kadın" },
                    { v: "male", l: "Erkek" },
                    { v: "other", l: "Diğer" },
                    { v: "prefer_not_to_say", l: "Belirtmek istemiyorum" },
                  ].map((o) => (
                    <label key={o.v} className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value={o.v} /> {o.l}
                    </label>
                  ))}
                </RadioGroup>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Vücut ölçüleriniz</h2>
              <p className="text-sm text-muted-foreground">
                Bu bilgiler hızlı bir BKİ tahmini için kullanılır. Opsiyoneldir.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="height_cm">Boy (cm)</Label>
                  <Input id="height_cm" type="number" value={form.height_cm} onChange={(e) => set("height_cm", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="weight_kg">Kilo (kg)</Label>
                  <Input id="weight_kg" type="number" value={form.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} />
                </div>
              </div>
              {bmi != null && (
                <div className="rounded-xl border border-border bg-brand-soft/40 p-4">
                  <p className="text-sm text-muted-foreground">Tahmini BKİ</p>
                  <p className="text-2xl font-bold text-foreground">{bmi}</p>
                  <p className="text-sm text-brand">{bmiLabel}</p>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Hedef & yaşam tarzı</h2>
              <div>
                <Label>Birincil hedefiniz</Label>
                <Select value={form.goal} onValueChange={(v) => set("goal", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kilo_vermek">Kilo vermek</SelectItem>
                    <SelectItem value="kilo_almak">Kilo almak</SelectItem>
                    <SelectItem value="kas_kazanmak">Kas kazanmak</SelectItem>
                    <SelectItem value="saglikli_beslenmek">Sağlıklı beslenmek</SelectItem>
                    <SelectItem value="hastalik_yonetimi">Hastalık yönetimi</SelectItem>
                    <SelectItem value="sporcu">Sporcu beslenmesi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Aktivite seviyesi</Label>
                <Select value={form.activity_level} onValueChange={(v) => set("activity_level", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sedanter">Hareketsiz (masa başı)</SelectItem>
                    <SelectItem value="hafif">Hafif aktif (haftada 1-3 gün)</SelectItem>
                    <SelectItem value="orta">Orta aktif (haftada 3-5 gün)</SelectItem>
                    <SelectItem value="cok">Çok aktif (haftada 6-7 gün)</SelectItem>
                    <SelectItem value="sporcu">Profesyonel sporcu</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-xl font-semibold">Sağlık & onay</h2>
              <div>
                <Label className="mb-2 block">Bilinen sağlık durumları</Label>
                <div className="flex flex-wrap gap-2">
                  {HEALTH.map((h) => (
                    <button
                      type="button"
                      key={h}
                      onClick={() => toggleArr("health_conditions", h)}
                      className={`rounded-full border px-3 py-1.5 text-xs ${
                        form.health_conditions.includes(h)
                          ? "border-brand bg-brand text-brand-foreground"
                          : "border-border bg-background text-foreground hover:bg-accent"
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label className="mb-2 block">Alerji / intolerans</Label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGIES.map((h) => (
                    <button
                      type="button"
                      key={h}
                      onClick={() => toggleArr("allergies", h)}
                      className={`rounded-full border px-3 py-1.5 text-xs ${
                        form.allergies.includes(h)
                          ? "border-brand bg-brand text-brand-foreground"
                          : "border-border bg-background text-foreground hover:bg-accent"
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="notes">Eklemek istediğiniz başka bilgi</Label>
                <Textarea id="notes" rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox
                    checked={form.kvkk_consent}
                    onCheckedChange={(v) => set("kvkk_consent", v === true)}
                  />
                  <span>
                    <Link to="/kvkk" className="text-brand hover:underline">KVKK Aydınlatma Metni</Link>'ni
                    okudum; kişisel verilerimin ön değerlendirme ve iletişim amacıyla işlenmesine
                    açık rıza veriyorum. *
                  </span>
                </label>
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || submitting}
            >
              <ChevronLeft className="mr-1 h-4 w-4" /> Geri
            </Button>
            {step < 3 ? (
              <Button
                type="button"
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
              >
                İleri <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={submit}
                disabled={submitting || !form.kvkk_consent}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
              >
                {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Gönder
              </Button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
