import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Award, Plus, Trash2, Eye, EyeOff, Upload, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Cert = {
  id: string;
  name: string;
  institution: string | null;
  year: number | null;
  image_url: string | null;
  description: string | null;
  display_order: number;
  is_visible: boolean;
};

export const Route = createFileRoute("/admin/sertifikalar/")({
  head: () => ({ meta: [{ title: "Sertifikalar — Yönetim" }] }),
  component: CertsAdmin,
});

function CertsAdmin() {
  const [items, setItems] = useState<Cert[]>([]);
  const [loading, setLoading] = useState(true);
  const [openNew, setOpenNew] = useState(false);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("certificates")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function toggleVisible(c: Cert) {
    const { error } = await supabase.from("certificates").update({ is_visible: !c.is_visible }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    load();
  }

  async function remove(id: string) {
    if (!confirm("Sertifika silinsin mi?")) return;
    const { error } = await supabase.from("certificates").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Sertifikalar & Diploma</h1>
            <p className="text-muted-foreground">Hakkımda sayfasında görüntülenir</p>
          </div>
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button className="bg-brand text-brand-foreground hover:bg-brand/90"><Plus className="mr-2 h-4 w-4" /> Yeni</Button>
          </DialogTrigger>
          <CertDialog onDone={() => { setOpenNew(false); load(); }} />
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? <p className="text-sm text-muted-foreground">Yükleniyor...</p>
          : items.length === 0 ? <p className="text-sm text-muted-foreground">Henüz sertifika eklenmemiş.</p>
            : items.map((c) => (
              <div key={c.id} className="overflow-hidden rounded-xl border border-border bg-card">
                {c.image_url ? (
                  <img src={c.image_url} alt={c.name} className="aspect-[4/3] w-full object-cover" />
                ) : <div className="flex aspect-[4/3] items-center justify-center bg-muted"><Award className="h-10 w-10 text-muted-foreground" /></div>}
                <div className="p-3">
                  <p className="text-sm font-semibold">{c.name}</p>
                  {c.institution && <p className="text-xs text-muted-foreground">{c.institution}{c.year ? ` · ${c.year}` : ""}</p>}
                  <div className="mt-3 flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => toggleVisible(c)}>
                      {c.is_visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => remove(c.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}

function CertDialog({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [year, setYear] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) { toast.error("Sertifika adı gerekli"); return; }
    setSaving(true);
    try {
      let url: string | null = null;
      if (file) {
        const ext = file.name.split(".").pop();
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("certificates").upload(path, file);
        if (error) throw error;
        url = supabase.storage.from("certificates").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from("certificates").insert({
        name,
        institution: institution || null,
        year: year ? Number(year) : null,
        description: description || null,
        image_url: url,
        is_visible: true,
      });
      if (error) throw error;
      toast.success("Sertifika eklendi");
      onDone();
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>Yeni Sertifika / Diploma</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div><Label>Ad *</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label>Kurum</Label><Input value={institution} onChange={(e) => setInstitution(e.target.value)} /></div>
        <div><Label>Yıl</Label><Input type="number" value={year} onChange={(e) => setYear(e.target.value)} /></div>
        <div><Label>Açıklama</Label><Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <div><Label>Görsel (PDF değil — JPG/PNG)</Label><Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <Button onClick={save} disabled={saving} className="w-full bg-brand text-brand-foreground hover:bg-brand/90">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          Kaydet
        </Button>
      </div>
    </DialogContent>
  );
}
