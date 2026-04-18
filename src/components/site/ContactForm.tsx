import { useState } from "react";
import { z } from "zod";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  name: z.string().trim().min(2, "Adınızı girin").max(100),
  email: z.string().trim().email("Geçerli bir e-posta girin").max(255),
  phone: z.string().trim().regex(/^[0-9+\s()-]{7,20}$/, "Geçerli bir telefon girin"),
  message: z.string().trim().min(10, "Mesajınız çok kısa").max(1000),
  consent: z.literal(true, { errorMap: () => ({ message: "Devam etmek için açık rıza gereklidir" }) }),
});

type FormState = { name: string; email: string; phone: string; message: string; consent: boolean };
const initial: FormState = { name: "", email: "", phone: "", message: "", consent: false };

export function ContactForm() {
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
      const { data: ins, error } = await supabase
        .from("contact_submissions")
        .insert({
          full_name: data.name,
          email: data.email,
          phone: data.phone,
          message: data.message,
          kvkk_consent: true,
        })
        .select("id")
        .single();
      if (error) throw error;

      await supabase.from("kvkk_consents").insert({
        consent_type: "contact_form",
        full_name: data.name,
        email: data.email,
        granted: true,
        related_entity: "contact_submissions",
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
        <h3 className="mt-3 text-base font-semibold text-foreground">Mesajınız alındı</h3>
        <p className="mt-1 text-sm text-muted-foreground">En kısa sürede size dönüş yapılacaktır.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ad Soyad" error={errors.name}>
          <Input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="Adınız Soyadınız" maxLength={100} required />
        </Field>
        <Field label="Telefon" error={errors.phone}>
          <Input value={data.phone} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="+90 ___ ___ __ __" maxLength={20} required />
        </Field>
      </div>
      <Field label="E-posta" error={errors.email}>
        <Input type="email" value={data.email} onChange={(e) => setData({ ...data, email: e.target.value })} placeholder="ornek@eposta.com" maxLength={255} required />
      </Field>
      <Field label="Mesajınız" error={errors.message}>
        <Textarea value={data.message} onChange={(e) => setData({ ...data, message: e.target.value })} placeholder="Bize iletmek istediğiniz mesaj..." rows={5} maxLength={1000} required />
      </Field>
      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
        <Checkbox id="consent" checked={data.consent} onCheckedChange={(v) => setData({ ...data, consent: v === true })} className="mt-0.5" />
        <Label htmlFor="consent" className="text-xs leading-relaxed text-muted-foreground">
          <Link to="/kvkk" className="text-brand underline underline-offset-2">KVKK Aydınlatma Metni</Link>
          'ni okudum, kişisel verilerimin iletişim amacıyla işlenmesine <strong>açık rıza</strong> veriyorum.
        </Label>
      </div>
      {errors.consent && <p className="-mt-2 text-xs text-destructive">{errors.consent}</p>}
      <Button type="submit" disabled={busy} className="w-full bg-brand text-brand-foreground hover:bg-brand/90">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Mesajı Gönder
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
