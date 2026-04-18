import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Send, Loader2, MessageCircle, Search, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/sohbet")({
  component: AdminChat,
});

type ClientRow = {
  id: string;
  full_name: string;
  email: string | null;
  unread?: number;
  last_at?: string | null;
};

type Message = {
  id: string;
  client_id: string;
  sender_id: string;
  sender_role: string;
  content: string;
  created_at: string;
  read_at: string | null;
  attachment_type: string | null;
};

type FoodLog = {
  id: string;
  client_id: string;
  log_date: string;
  meal_type: string;
  description: string | null;
  photo_url: string | null;
  calories: number | null;
  dietitian_comment: string | null;
  created_at: string;
};

function AdminChat() {
  const { user } = useAuth();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<"chat" | "diary">("chat");
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);

  // Load clients with unread counts
  useEffect(() => {
    (async () => {
      const c = await supabase
        .from("clients")
        .select("id, full_name, email")
        .eq("is_active", true)
        .order("full_name");
      if (!c.data) return;

      // unread per client (messages from client where read_at is null)
      const m = await supabase
        .from("messages")
        .select("client_id, sender_role, read_at, created_at");
      const map: Record<string, { unread: number; last: string | null }> = {};
      (m.data ?? []).forEach((row) => {
        const o = (map[row.client_id] ??= { unread: 0, last: null });
        if (row.sender_role === "client" && !row.read_at) o.unread += 1;
        if (!o.last || row.created_at > o.last) o.last = row.created_at;
      });

      const enriched = c.data.map((cl) => ({
        ...cl,
        unread: map[cl.id]?.unread ?? 0,
        last_at: map[cl.id]?.last ?? null,
      }));
      enriched.sort((a, b) => {
        if ((b.unread ?? 0) !== (a.unread ?? 0)) return (b.unread ?? 0) - (a.unread ?? 0);
        return (b.last_at ?? "").localeCompare(a.last_at ?? "");
      });
      setClients(enriched);
    })();
  }, []);

  // Load messages + food logs for active client
  useEffect(() => {
    if (!activeId) return;
    (async () => {
      const [msg, fl] = await Promise.all([
        supabase.from("messages").select("*").eq("client_id", activeId).order("created_at", { ascending: true }),
        supabase.from("food_logs").select("*").eq("client_id", activeId).order("created_at", { ascending: false }).limit(30),
      ]);
      setMessages((msg.data ?? []) as Message[]);
      setFoodLogs((fl.data ?? []) as FoodLog[]);
      // mark client messages as read
      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("client_id", activeId)
        .eq("sender_role", "client")
        .is("read_at", null);
      setClients((prev) => prev.map((c) => (c.id === activeId ? { ...c, unread: 0 } : c)));
    })();
  }, [activeId]);

  // Realtime
  useEffect(() => {
    if (!activeId) return;
    const channel = supabase
      .channel(`admin-messages:${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `client_id=eq.${activeId}` },
        (payload) => setMessages((prev) => [...prev, payload.new as Message])
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeId]);

  useEffect(() => {
    if (tab === "chat") endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, tab]);

  async function send() {
    if (!activeId || !user || !text.trim()) return;
    setSending(true);
    const content = text.trim();
    const { error } = await supabase.from("messages").insert({
      client_id: activeId,
      sender_id: user.id,
      sender_role: "dietitian",
      content,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");

    // Fire-and-forget push to the client (non-blocking)
    void (async () => {
      try {
        const { data: c } = await supabase
          .from("clients")
          .select("user_id")
          .eq("id", activeId)
          .maybeSingle();
        if (!c?.user_id) return;
        const { sendPush } = await import("@/lib/push");
        await sendPush({
          user_id: c.user_id,
          type: "new_message",
          title: "Yeni mesaj",
          body: content.length > 80 ? content.slice(0, 77) + "..." : content,
          url: "/panel/sohbet",
          tag: `chat-${activeId}`,
        });
      } catch (_) {
        /* ignore push errors */
      }
    })();
  }

  async function saveComment(logId: string) {
    const draft = (commentDrafts[logId] ?? "").trim();
    if (!draft) return;
    const { error } = await supabase
      .from("food_logs")
      .update({ dietitian_comment: draft, dietitian_commented_at: new Date().toISOString() })
      .eq("id", logId);
    if (error) return toast.error(error.message);
    setFoodLogs((prev) =>
      prev.map((l) => (l.id === logId ? { ...l, dietitian_comment: draft } : l))
    );
    setCommentDrafts((d) => ({ ...d, [logId]: "" }));
    toast.success("Yorum kaydedildi.");
  }

  function photoSrc(path: string | null): string | null {
    if (!path) return null;
    const { data } = supabase.storage.from("food-photos").getPublicUrl(path);
    return data.publicUrl;
  }

  const filtered = clients.filter((c) =>
    c.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (c.email ?? "").toLowerCase().includes(search.toLowerCase())
  );
  const active = clients.find((c) => c.id === activeId);

  return (
    <div className="grid h-[calc(100vh-9rem)] grid-cols-[280px_1fr] overflow-hidden rounded-2xl border border-border bg-card">
      {/* Client list */}
      <aside className="flex flex-col border-r border-border">
        <div className="border-b border-border p-3">
          <h2 className="mb-2 text-sm font-semibold">Danışanlar</h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ara…" className="pl-8" />
          </div>
        </div>
        <ul className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="p-4 text-center text-xs text-muted-foreground">Danışan yok.</li>
          ) : (
            filtered.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setActiveId(c.id)}
                  className={`flex w-full items-start justify-between gap-2 border-b border-border/50 px-3 py-2.5 text-left text-sm hover:bg-muted ${
                    activeId === c.id ? "bg-muted" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.full_name}</p>
                    {c.email && <p className="truncate text-xs text-muted-foreground">{c.email}</p>}
                  </div>
                  {c.unread ? (
                    <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-brand-foreground">
                      {c.unread}
                    </span>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      </aside>

      {/* Right pane */}
      <section className="flex min-w-0 flex-col">
        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <MessageCircle className="mb-2 h-10 w-10" />
            Soldan bir danışan seçin.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="font-semibold">{active.full_name}</p>
                {active.email && <p className="text-xs text-muted-foreground">{active.email}</p>}
              </div>
              <div className="flex gap-1 rounded-lg bg-muted p-1 text-xs">
                <button
                  onClick={() => setTab("chat")}
                  className={`rounded-md px-3 py-1 ${tab === "chat" ? "bg-background shadow-sm" : ""}`}
                >
                  Sohbet
                </button>
                <button
                  onClick={() => setTab("diary")}
                  className={`rounded-md px-3 py-1 ${tab === "diary" ? "bg-background shadow-sm" : ""}`}
                >
                  Yemek Günlüğü ({foodLogs.length})
                </button>
              </div>
            </div>

            {tab === "chat" ? (
              <>
                <div className="flex-1 overflow-y-auto bg-muted/30 p-4">
                  {messages.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">Henüz mesaj yok.</p>
                  ) : (
                    <ul className="space-y-2">
                      {messages.map((m) => {
                        const mine = m.sender_role === "dietitian";
                        const isSystem = !!m.attachment_type && m.attachment_type.startsWith("system_");
                        return (
                          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${
                              isSystem
                                ? "border border-dashed border-brand/40 bg-brand/5 text-foreground"
                                : mine ? "bg-brand text-brand-foreground" : "bg-background border border-border"
                            }`}>
                              {isSystem && (
                                <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold text-brand">
                                  <Sparkles className="h-3 w-3" /> Sistem özeti
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words">{m.content}</p>
                              <p className={`mt-1 text-[10px] ${isSystem ? "text-muted-foreground" : mine ? "text-brand-foreground/70" : "text-muted-foreground"}`}>
                                {new Date(m.created_at).toLocaleString("tr-TR", {
                                  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                                })}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                      <div ref={endRef} />
                    </ul>
                  )}
                </div>
                <form
                  onSubmit={(e) => { e.preventDefault(); send(); }}
                  className="flex gap-2 border-t border-border p-3"
                >
                  <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mesaj yaz…" />
                  <Button type="submit" size="icon" disabled={sending || !text.trim()}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-4">
                {foodLogs.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Bu danışan henüz yemek günlüğü tutmamış.</p>
                ) : (
                  <ul className="space-y-3">
                    {foodLogs.map((l) => {
                      const src = photoSrc(l.photo_url);
                      return (
                        <li key={l.id} className="rounded-xl border border-border bg-background p-3">
                          <div className="flex items-start gap-3">
                            {src && (
                              <img src={src} alt="" className="h-20 w-20 shrink-0 rounded-md object-cover" loading="lazy" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-medium text-brand">{l.meal_type}</p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(l.created_at).toLocaleString("tr-TR", {
                                    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                                  })}
                                </p>
                              </div>
                              {l.description && <p className="mt-0.5 text-sm">{l.description}</p>}
                              {l.calories != null && (
                                <p className="mt-0.5 text-xs text-muted-foreground">{l.calories} kcal</p>
                              )}
                            </div>
                          </div>

                          {l.dietitian_comment ? (
                            <div className="mt-2 rounded-md bg-muted p-2 text-xs">
                              <p className="mb-0.5 font-semibold">Yorumun:</p>
                              <p className="whitespace-pre-wrap">{l.dietitian_comment}</p>
                            </div>
                          ) : (
                            <div className="mt-2 flex gap-2">
                              <Textarea
                                value={commentDrafts[l.id] ?? ""}
                                onChange={(e) => setCommentDrafts((d) => ({ ...d, [l.id]: e.target.value }))}
                                placeholder="Bu öğüne yorum yaz…"
                                rows={2}
                                className="text-xs"
                              />
                              <Button size="sm" onClick={() => saveComment(l.id)}>Gönder</Button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
