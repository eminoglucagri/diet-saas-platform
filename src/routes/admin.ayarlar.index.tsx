import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { applyTheme, THEMES } from "@/lib/themes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/ayarlar/")({
  component: SettingsPage,
});

function SettingsPage() {
  const { settings, refresh } = useSiteSettings();
  const [form, setForm] = useState<any>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (settings) setForm(settings); }, [settings]);

  function set(k: string, v: any) { setForm((f: any) => ({ ...f, [k]: v })); }

  async function save() {
    setBusy(true);
    const { id, ...rest } = form;
    const { error } = await supabase.from("site_settings").update(rest).eq("id", id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Kaydedildi");
    refresh();
  }

  if (!settings || !form.id) return <div className="text-sm text-muted-foreground">Yükleniyor...</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="text-2xl font-bold">Site Ayarları</h1>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Tema</h2>
        <p className="text-sm text-muted-foreground">Site genelinde anında uygulanır</p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { set("active_theme", t.id); applyTheme(t.id); }}
              className={`rounded-xl border-2 p-4 text-left transition-all ${form.active_theme === t.id ? "border-brand shadow-md" : "border-border hover:border-brand/40"}`}
            >
              <div className="flex gap-1">
                {t.swatch.map((c, i) => <span key={i} style={{ background: c }} className="h-8 w-8 rounded-md" />)}
              </div>
              <p className="mt-3 font-medium">{t.name}</p>
              <p className="text-xs text-muted-foreground">{t.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Site Bilgileri</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div><Label>Site adı</Label><Input value={form.site_name ?? ""} onChange={(e) => set("site_name", e.target.value)} /></div>
          <div><Label>Slogan</Label><Input value={form.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} /></div>
          <div className="md:col-span-2"><Label>Hakkında metni</Label><Textarea rows={4} value={form.about_text ?? ""} onChange={(e) => set("about_text", e.target.value)} /></div>
          <div><Label>Logo URL</Label><Input value={form.logo_url ?? ""} onChange={(e) => set("logo_url", e.target.value)} /></div>
          <div><Label>Hero görsel URL</Label><Input value={form.hero_image_url ?? ""} onChange={(e) => set("hero_image_url", e.target.value)} /></div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">İletişim</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div><Label>Telefon</Label><Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></div>
          <div><Label>WhatsApp (90555... formatında)</Label><Input value={form.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} /></div>
          <div><Label>E-posta</Label><Input value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} /></div>
          <div><Label>Adres</Label><Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></div>
          <div><Label>Instagram</Label><Input value={form.instagram ?? ""} onChange={(e) => set("instagram", e.target.value)} /></div>
          <div><Label>YouTube</Label><Input value={form.youtube ?? ""} onChange={(e) => set("youtube", e.target.value)} /></div>
          <div><Label>LinkedIn</Label><Input value={form.linkedin ?? ""} onChange={(e) => set("linkedin", e.target.value)} /></div>
          <div><Label>Facebook</Label><Input value={form.facebook ?? ""} onChange={(e) => set("facebook", e.target.value)} /></div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Hukuki Metinler</h2>
        <div><Label>KVKK Aydınlatma Metni</Label><Textarea rows={6} value={form.kvkk_text ?? ""} onChange={(e) => set("kvkk_text", e.target.value)} /></div>
        <div><Label>Çerez Politikası Metni</Label><Textarea rows={4} value={form.cookie_text ?? ""} onChange={(e) => set("cookie_text", e.target.value)} /></div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">SEO</h2>
        <div><Label>Meta Title</Label><Input value={form.meta_title ?? ""} onChange={(e) => set("meta_title", e.target.value)} /></div>
        <div><Label>Meta Description</Label><Textarea rows={2} value={form.meta_description ?? ""} onChange={(e) => set("meta_description", e.target.value)} /></div>
        <div><Label>Google Analytics ID</Label><Input value={form.google_analytics_id ?? ""} onChange={(e) => set("google_analytics_id", e.target.value)} placeholder="G-XXXXXXX" /></div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={save} disabled={busy} size="lg" className="bg-brand text-brand-foreground shadow-lg hover:bg-brand/90">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Tüm Değişiklikleri Kaydet
        </Button>
      </div>
    </div>
  );
}
