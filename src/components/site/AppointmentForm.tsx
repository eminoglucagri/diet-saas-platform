import { useState } from "react";
import { z } from "zod";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  name: z.string().trim().min(2, "Adınızı girin").max(100),
  email: z.string().trim().email("Geçerli bir e-posta girin").max(255),
  phone: z.string().trim().regex(/^[0-9+\s()-]{7,20}$/, "Geçerli bir telefon girin"),
  type: z.enum(["online", "in_person"], { errorMap: () => ({ message: "Görüşme tipi seçin" }) }),
  date: z.string().min(1, "Tarih seçin"),
  time: z.string().min(1, "Saat seçin"),
  note: z.string().trim().max(500).optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "Devam etmek için açık rıza gereklidir" }) }),
});

type FormState = {
  name: string; email: string; phone: string;
  type: "online" | "in_person" | "";
  date: string; time: string; note: string; consent: boolean;
};
const initial: FormState = { name: "", email: "", phone: "", type: "", date: "", time: "", note: "", consent: false };
const times = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];

function addOneHour(t: string) {
  const [h, m] = t.split(":").map(Number);
  const nh = (h + 1).toString().padStart(2, "0");
  return `${nh}:${m.toString().padStart(2, "0")}`;
}

export function AppointmentForm() {
  const [data, setData] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = schema.safeParse(data);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0]?.toString() ?? "_";
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { data: ins, error } = await supabase.from("appointments").insert({
        client_name: data.name,
        client_email: data.email,
        client_phone: data.phone,
        appointment_date: data.date,
        start_time: data.time,
        end_time: addOneHour(data.time),
        type: data.type as "online" | "in_person",
        notes: data.note || null,
        status: "pending",
      }).select("id").single();
      if (error) throw error;

      await supabase.from("kvkk_consents").insert({
        consent_type: "appointment_request",
        full_name: data.name,
        email: data.email,
        granted: true,
        related_entity: "appointments",
        related_id: ins?.id ?? null,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      });
      setSubmitted(true);
    } catch (e) {
      toast.error((e as Error).message ?? "Gönderilemedi");
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-brand" />
        <h3 className="mt-3 text-base font-semibold text-foreground">Randevu talebiniz alındı</h3>
        <p className="mt-1 text-sm text-muted-foreground">Talebiniz değerlendirilip en kısa sürede size dönüş yapılacaktır.</p>
      </div>
    );
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ad Soyad" error={errors.name}>
          <Input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} maxLength={100} required />
        </Field>
        <Field label="Telefon" error={errors.phone}>
          <Input value={data.phone} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="+90 ___ ___ __ __" maxLength={20} required />
        </Field>
      </div>
      <Field label="E-posta" error={errors.email}>
        <Input type="email" value={data.email} onChange={(e) => setData({ ...data, email: e.target.value })} maxLength={255} required />
      </Field>
      <Field label="Görüşme tipi" error={errors.type}>
        <Select value={data.type} onValueChange={(v) => setData({ ...data, type: v as FormState["type"] })}>
          <SelectTrigger><SelectValue placeholder="Görüşme tipini seçin" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="online">Online görüşme</SelectItem>
            <SelectItem value="in_person">Yüz yüze görüşme</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tercih edilen tarih" error={errors.date}>
          <Input type="date" min={today} value={data.date} onChange={(e) => setData({ ...data, date: e.target.value })} required />
        </Field>
        <Field label="Tercih edilen saat" error={errors.time}>
          <Select value={data.time} onValueChange={(v) => setData({ ...data, time: v })}>
            <SelectTrigger><SelectValue placeholder="Saat seçin" /></SelectTrigger>
            <SelectContent>
              {times.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Not (opsiyonel)" error={errors.note}>
        <Textarea value={data.note} onChange={(e) => setData({ ...data, note: e.target.value })} rows={3} maxLength={500} placeholder="Eklemek istediğiniz bir bilgi var mı?" />
      </Field>
      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
        <Checkbox id="consent-app" checked={data.consent} onCheckedChange={(v) => setData({ ...data, consent: v === true })} className="mt-0.5" />
        <Label htmlFor="consent-app" className="text-xs leading-relaxed text-muted-foreground">
          <Link to="/kvkk" className="text-brand underline underline-offset-2">KVKK Aydınlatma Metni</Link>
          'ni okudum, randevu organizasyonu amacıyla kişisel verilerimin işlenmesine <strong>açık rıza</strong> veriyorum.
        </Label>
      </div>
      {errors.consent && <p className="-mt-2 text-xs text-destructive">{errors.consent}</p>}
      <Button type="submit" disabled={busy} className="w-full bg-brand text-brand-foreground hover:bg-brand/90">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Randevu Talebi Gönder
      </Button>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
