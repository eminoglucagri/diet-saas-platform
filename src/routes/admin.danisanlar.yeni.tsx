import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/danisanlar/yeni")({
  component: NewClient,
});

const schema = z.object({
  full_name: z.string().min(2).max(100),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
  birth_date: z.string().optional().or(z.literal("")),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  height_cm: z.coerce.number().min(50).max(250).optional().or(z.nan()),
  goal: z.string().max(300).optional().or(z.literal("")),
  allergies: z.string().max(500).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

function NewClient() {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    full_name: "", email: "", phone: "", birth_date: "", gender: "prefer_not_to_say" as const,
    height_cm: "", goal: "", allergies: "", notes: "",
  });

  function set<K extends keyof typeof form>(k: K, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setBusy(true);
    const payload: any = { ...parsed.data };
    if (!payload.email) delete payload.email;
    if (!payload.phone) delete payload.phone;
    if (!payload.birth_date) delete payload.birth_date;
    if (!payload.height_cm || isNaN(payload.height_cm)) delete payload.height_cm;
    if (!payload.goal) delete payload.goal;
    if (!payload.notes) delete payload.notes;
    if (payload.allergies) payload.allergies = payload.allergies.split(",").map((s: string) => s.trim()).filter(Boolean);
    else delete payload.allergies;
    const { data, error } = await supabase.from("clients").insert(payload).select().single();
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Danışan eklendi");
    nav({ to: "/admin/danisanlar/$id" as string, params: { id: data.id } });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/admin/danisanlar" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Danışanlara dön
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Yeni Danışan</h1>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>Ad Soyad *</Label>
            <Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} required />
          </div>
          <div><Label>E-posta</Label><Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
          <div><Label>Telefon</Label><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div><Label>Doğum tarihi</Label><Input type="date" value={form.birth_date} onChange={(e) => set("birth_date", e.target.value)} /></div>
          <div>
            <Label>Cinsiyet</Label>
            <select value={form.gender} onChange={(e) => set("gender", e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
              <option value="prefer_not_to_say">Belirtmek istemiyorum</option>
              <option value="female">Kadın</option>
              <option value="male">Erkek</option>
              <option value="other">Diğer</option>
            </select>
          </div>
          <div><Label>Boy (cm)</Label><Input type="number" value={form.height_cm} onChange={(e) => set("height_cm", e.target.value)} /></div>
          <div className="md:col-span-2"><Label>Hedef</Label><Input value={form.goal} onChange={(e) => set("goal", e.target.value)} placeholder="Örn. 8 kg vermek" /></div>
          <div className="md:col-span-2"><Label>Alerjiler (virgülle ayır)</Label><Input value={form.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="fındık, süt" /></div>
          <div className="md:col-span-2"><Label>Notlar</Label><Textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></div>
        </div>
        <Button type="submit" disabled={busy} className="bg-brand text-brand-foreground hover:bg-brand/90">
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Kaydet
        </Button>
      </form>
    </div>
  );
}
