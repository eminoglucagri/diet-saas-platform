import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Star, Check, X, Eye, EyeOff, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/yorumlar/")({
  component: AdminTestimonialsPage,
});

function AdminTestimonialsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("testimonials").select("*").order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function approve(id: string) {
    const { error } = await supabase.from("testimonials").update({
      status: "approved",
      is_published: true,
      approved_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Onaylandı ve yayınlandı"); load(); }
  }
  async function reject(id: string) {
    const { error } = await supabase.from("testimonials").update({ status: "rejected", is_published: false }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Reddedildi"); load(); }
  }
  async function togglePublish(id: string, current: boolean) {
    const { error } = await supabase.from("testimonials").update({ is_published: !current }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success(current ? "Yayından kaldırıldı" : "Yayınlandı"); load(); }
  }
  async function remove(id: string) {
    if (!confirm("Bu yorumu silmek istediğine emin misin?")) return;
    const { error } = await supabase.from("testimonials").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Silindi"); load(); }
  }

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);
  const counts = {
    pending: items.filter((i) => i.status === "pending").length,
    approved: items.filter((i) => i.status === "approved").length,
    rejected: items.filter((i) => i.status === "rejected").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Müşteri Yorumları</h1>
        <p className="text-sm text-muted-foreground">{items.length} yorum · {counts.pending} onay bekliyor</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { v: "pending", l: `Bekliyor (${counts.pending})` },
          { v: "approved", l: `Onaylı (${counts.approved})` },
          { v: "rejected", l: `Reddedildi (${counts.rejected})` },
          { v: "all", l: "Tümü" },
        ].map((f) => (
          <button key={f.v} onClick={() => setFilter(f.v as any)} className={`rounded-full px-3 py-1 text-sm ${filter === f.v ? "bg-brand text-brand-foreground" : "bg-muted hover:bg-muted/80"}`}>
            {f.l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">Yorum yok.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((t) => (
            <article key={t.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{t.display_name}</p>
                  <div className="mt-1 flex">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < t.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
                    ))}
                  </div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] ${
                  t.status === "approved" ? "bg-brand/10 text-brand" :
                  t.status === "pending" ? "bg-amber-500/10 text-amber-700" :
                  "bg-destructive/10 text-destructive"
                }`}>{t.status}</span>
              </div>
              {t.title && <p className="mt-2 font-medium">{t.title}</p>}
              <p className="mt-1 text-sm text-muted-foreground">{t.content}</p>
              <p className="mt-2 text-[10px] text-muted-foreground">{new Date(t.created_at).toLocaleDateString("tr-TR")}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                {t.status !== "approved" && (
                  <Button size="sm" onClick={() => approve(t.id)} className="bg-brand text-brand-foreground hover:bg-brand/90">
                    <Check className="mr-1 h-3.5 w-3.5" /> Onayla
                  </Button>
                )}
                {t.status !== "rejected" && (
                  <Button size="sm" variant="outline" onClick={() => reject(t.id)}>
                    <X className="mr-1 h-3.5 w-3.5" /> Reddet
                  </Button>
                )}
                {t.status === "approved" && (
                  <Button size="sm" variant="outline" onClick={() => togglePublish(t.id, t.is_published)}>
                    {t.is_published ? <><EyeOff className="mr-1 h-3.5 w-3.5" /> Gizle</> : <><Eye className="mr-1 h-3.5 w-3.5" /> Yayınla</>}
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => remove(t.id)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
