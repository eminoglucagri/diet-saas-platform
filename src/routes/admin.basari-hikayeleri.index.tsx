import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles, Plus, Trash2, Eye, EyeOff, Upload, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Story = {
  id: string;
  title: string;
  client_display_name: string | null;
  story: string | null;
  before_image_url: string | null;
  after_image_url: string | null;
  weight_lost_kg: number | null;
  duration_weeks: number | null;
  consent_granted: boolean;
  is_published: boolean;
  display_order: number;
};

export const Route = createFileRoute("/admin/basari-hikayeleri/")({
  head: () => ({ meta: [{ title: "Başarı Hikayeleri — Yönetim" }] }),
  component: StoriesAdmin,
});

function StoriesAdmin() {
  const [items, setItems] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [openNew, setOpenNew] = useState(false);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("success_stories")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function togglePublished(s: Story) {
    if (!s.consent_granted && !s.is_published) {
      toast.error("Yayına almak için önce KVKK açık rıza onayını işaretleyin.");
      return;
    }
    const { error } = await supabase
      .from("success_stories")
      .update({ is_published: !s.is_published })
      .eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    load();
  }

  async function remove(id: string) {
    if (!confirm("Bu hikayeyi silmek istediğinize emin misiniz?")) return;
    const { error } = await supabase.from("success_stories").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Silindi");
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Başarı Hikayeleri</h1>
            <p className="text-muted-foreground">Öncesi / sonrası danışan hikayeleri</p>
          </div>
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button className="bg-brand text-brand-foreground hover:bg-brand/90"><Plus className="mr-2 h-4 w-4" /> Yeni Hikaye</Button>
          </DialogTrigger>
          <StoryDialog onDone={() => { setOpenNew(false); load(); }} />
        </Dialog>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {loading ? (
          <p className="p-6 text-sm text-muted-foreground">Yükleniyor...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Henüz hikaye eklenmemiş.</p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex gap-2">
                  {s.before_image_url ? (
                    <img src={s.before_image_url} alt="" className="h-14 w-14 rounded object-cover" />
                  ) : <div className="h-14 w-14 rounded bg-muted" />}
                  {s.after_image_url ? (
                    <img src={s.after_image_url} alt="" className="h-14 w-14 rounded object-cover" />
                  ) : <div className="h-14 w-14 rounded bg-muted" />}
                </div>
                <div className="flex-1 min-w-[200px]">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.client_display_name || "—"}
                    {s.weight_lost_kg ? ` · −${s.weight_lost_kg}kg` : ""}
                    {s.duration_weeks ? ` · ${s.duration_weeks}h` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {s.consent_granted ? (
                    <span className="rounded-full bg-brand/10 px-2 py-1 text-brand">KVKK ✓</span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">KVKK gerekli</span>
                  )}
                  {s.is_published ? (
                    <span className="rounded-full bg-brand px-2 py-1 text-brand-foreground">Yayında</span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">Taslak</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => togglePublished(s)}>
                    {s.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => remove(s.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StoryDialog({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [story, setStory] = useState("");
  const [weightLost, setWeightLost] = useState("");
  const [duration, setDuration] = useState("");
  const [consent, setConsent] = useState(false);
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function uploadOne(file: File) {
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("success-stories").upload(path, file, { upsert: false });
    if (error) throw error;
    return supabase.storage.from("success-stories").getPublicUrl(path).data.publicUrl;
  }

  async function save() {
    if (!title.trim()) { toast.error("Başlık gerekli"); return; }
    if (!consent) { toast.error("Yayınlamak için açık rıza onayı zorunlu"); return; }
    setSaving(true);
    try {
      const beforeUrl = beforeFile ? await uploadOne(beforeFile) : null;
      const afterUrl = afterFile ? await uploadOne(afterFile) : null;
      const { error } = await supabase.from("success_stories").insert({
        title,
        client_display_name: name || null,
        story: story || null,
        before_image_url: beforeUrl,
        after_image_url: afterUrl,
        weight_lost_kg: weightLost ? Number(weightLost) : null,
        duration_weeks: duration ? Number(duration) : null,
        consent_granted: true,
        is_published: false,
      });
      if (error) throw error;
      toast.success("Hikaye eklendi (taslak). Yayınlamak için göz simgesine tıklayın.");
      onDone();
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle>Yeni Başarı Hikayesi</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div><Label>Başlık *</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><Label>Danışan görünür adı (örn. "Ayşe K.")</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label>Hikaye</Label><Textarea rows={3} value={story} onChange={(e) => setStory(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Verilen kilo (kg)</Label><Input type="number" value={weightLost} onChange={(e) => setWeightLost(e.target.value)} /></div>
          <div><Label>Süre (hafta)</Label><Input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Öncesi görseli</Label>
            <Input type="file" accept="image/*" onChange={(e) => setBeforeFile(e.target.files?.[0] ?? null)} />
          </div>
          <div>
            <Label>Sonrası görseli</Label>
            <Input type="file" accept="image/*" onChange={(e) => setAfterFile(e.target.files?.[0] ?? null)} />
          </div>
        </div>
        <label className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm">
          <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
          <span>Danışanın yazılı/dijital açık rızasını aldım, görsellerin ve bilgilerin web sitesinde yayınlanmasını onayladı.</span>
        </label>
        <Button onClick={save} disabled={saving} className="w-full bg-brand text-brand-foreground hover:bg-brand/90">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          Kaydet
        </Button>
      </div>
    </DialogContent>
  );
}
