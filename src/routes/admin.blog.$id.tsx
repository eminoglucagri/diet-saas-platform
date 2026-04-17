import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/blog/$id")({
  component: BlogEdit,
});

function slugify(s: string) {
  return s.toLowerCase()
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function BlogEdit() {
  const { id } = Route.useParams();
  const isNew = id === "yeni";
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [form, setForm] = useState({
    title: "", slug: "", excerpt: "", content: "", category: "", tags: "",
    status: "draft" as "draft" | "published",
    cover_image_url: "", meta_title: "", meta_description: "",
  });

  useEffect(() => {
    if (isNew) return;
    supabase.from("blog_posts").select("*").eq("id", id).single().then(({ data }) => {
      if (data) setForm({
        title: data.title, slug: data.slug, excerpt: data.excerpt ?? "", content: data.content,
        category: data.category ?? "", tags: (data.tags ?? []).join(", "), status: (data.status === "published" ? "published" : "draft"),
        cover_image_url: data.cover_image_url ?? "", meta_title: data.meta_title ?? "", meta_description: data.meta_description ?? "",
      });
    });
  }, [id, isNew]);

  function set<K extends keyof typeof form>(k: K, v: any) { setForm((f) => ({ ...f, [k]: v })); }

  async function aiDraft() {
    if (!form.title) { toast.error("Önce başlık girin"); return; }
    setAiBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-blog-draft", {
        body: { title: form.title, category: form.category },
      });
      if (error) throw error;
      if (data?.content) {
        set("content", data.content);
        if (data.excerpt) set("excerpt", data.excerpt);
        if (data.meta_description) set("meta_description", data.meta_description);
        toast.success("Taslak üretildi");
      }
    } catch (e: any) { toast.error(e.message ?? "AI hatası"); }
    setAiBusy(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.content) { toast.error("Başlık ve içerik gerekli"); return; }
    setBusy(true);
    const payload: any = {
      title: form.title,
      slug: form.slug || slugify(form.title),
      excerpt: form.excerpt || null,
      content: form.content,
      category: form.category || null,
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      status: form.status,
      cover_image_url: form.cover_image_url || null,
      meta_title: form.meta_title || form.title,
      meta_description: form.meta_description || form.excerpt || null,
      published_at: form.status === "published" ? new Date().toISOString() : null,
    };
    const { error } = isNew
      ? await supabase.from("blog_posts").insert(payload)
      : await supabase.from("blog_posts").update(payload).eq("id", id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Kaydedildi");
    nav({ to: "/admin/blog" });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/admin/blog" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Bloga dön
      </Link>
      <h1 className="text-2xl font-bold">{isNew ? "Yeni Yazı" : "Yazıyı Düzenle"}</h1>
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div><Label>Başlık *</Label><Input value={form.title} onChange={(e) => set("title", e.target.value)} required /></div>
        <div><Label>Slug</Label><Input value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="otomatik üretilir" /></div>
        <div className="grid gap-4 md:grid-cols-2">
          <div><Label>Kategori</Label><Input value={form.category} onChange={(e) => set("category", e.target.value)} /></div>
          <div><Label>Etiketler (virgül)</Label><Input value={form.tags} onChange={(e) => set("tags", e.target.value)} /></div>
        </div>
        <div><Label>Kapak görseli URL</Label><Input value={form.cover_image_url} onChange={(e) => set("cover_image_url", e.target.value)} /></div>
        <div><Label>Özet</Label><Textarea rows={2} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} /></div>
        <div>
          <div className="flex items-center justify-between">
            <Label>İçerik (Markdown) *</Label>
            <Button type="button" size="sm" variant="outline" disabled={aiBusy} onClick={aiDraft}>
              {aiBusy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Sparkles className="mr-1 h-3 w-3" />} AI Taslak
            </Button>
          </div>
          <Textarea rows={14} value={form.content} onChange={(e) => set("content", e.target.value)} required className="font-mono text-sm" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div><Label>Meta Title</Label><Input value={form.meta_title} onChange={(e) => set("meta_title", e.target.value)} /></div>
          <div><Label>Meta Description</Label><Input value={form.meta_description} onChange={(e) => set("meta_description", e.target.value)} /></div>
        </div>
        <div>
          <Label>Durum</Label>
          <select value={form.status} onChange={(e) => set("status", e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="draft">Taslak</option>
            <option value="published">Yayında</option>
          </select>
        </div>
        <Button type="submit" disabled={busy} className="bg-brand text-brand-foreground hover:bg-brand/90">
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Kaydet
        </Button>
      </form>
    </div>
  );
}
