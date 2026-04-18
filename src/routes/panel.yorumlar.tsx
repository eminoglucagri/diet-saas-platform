import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Star, MessageSquareQuote, Loader2, Check, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/yorumlar")({
  component: TestimonialsPage,
});

function TestimonialsPage() {
  const { user } = useAuth();
  const [client, setClient] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!user) return;
    const { data: c } = await supabase.from("clients").select("*").eq("user_id", user.id).maybeSingle();
    setClient(c);
    if (!c) return;
    const { data } = await supabase
      .from("testimonials")
      .select("*")
      .eq("client_id", c.id)
      .order("created_at", { ascending: false });
    setItems(data ?? []);
  }
  useEffect(() => { load(); }, [user]);

  async function submit() {
    if (!client) { toast.error("Danışan profili bulunamadı"); return; }
    if (content.trim().length < 10) { toast.error("Yorum en az 10 karakter olmalı"); return; }
    setBusy(true);
    const { error } = await supabase.from("testimonials").insert({
      client_id: client.id,
      display_name: client.full_name,
      rating,
      title: title.trim() || null,
      content: content.trim(),
      status: "pending",
      is_published: false,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Yorumun gönderildi, admin onayı bekleniyor");
      setTitle(""); setContent(""); setRating(5);
      load();
    }
    setBusy(false);
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-6 pb-24">
      <div className="mb-4">
        <h1 className="text-xl font-bold">Yorumların</h1>
        <p className="mt-1 text-sm text-muted-foreground">Deneyimini paylaş, başkalarına ilham ver.</p>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold">Yeni yorum</p>

        <div className="mt-3 flex items-center gap-1">
          {[1,2,3,4,5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className="p-1">
              <Star className={`h-7 w-7 ${n <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
            </button>
          ))}
        </div>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Başlık (opsiyonel)"
          maxLength={120}
          className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Süreç nasıl gitti? Neler değişti?"
          rows={4}
          maxLength={2000}
          className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <p className="mt-1 text-right text-[10px] text-muted-foreground">{content.length}/2000</p>

        <Button onClick={submit} disabled={busy} className="mt-2 w-full bg-brand text-brand-foreground hover:bg-brand/90">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Gönder"}
        </Button>
      </section>

      <h2 className="mt-6 mb-2 text-sm font-semibold text-muted-foreground">GEÇMİŞ</h2>
      {items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <MessageSquareQuote className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Henüz yorumun yok.</p>
        </div>
      )}
      <div className="space-y-2">
        {items.map((t) => (
          <article key={t.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={`h-4 w-4 ${i < t.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
                ))}
              </div>
              {t.status === "approved" && t.is_published ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] text-brand"><Check className="h-3 w-3" />Yayında</span>
              ) : t.status === "rejected" ? (
                <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] text-destructive">Reddedildi</span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-700"><Clock className="h-3 w-3" />Onay bekliyor</span>
              )}
            </div>
            {t.title && <p className="mt-2 font-medium">{t.title}</p>}
            <p className="mt-1 text-sm text-muted-foreground">{t.content}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
