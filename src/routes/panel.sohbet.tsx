import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/sohbet")({
  component: Chat,
});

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

function Chat() {
  const { user } = useAuth();
  const [clientId, setClientId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("id").eq("user_id", user.id).maybeSingle();
      if (!c.data) return;
      setClientId(c.data.id);
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("client_id", c.data.id)
        .order("created_at", { ascending: true });
      setMessages(data ?? []);
      // mark dietitian messages as read
      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("client_id", c.data.id)
        .eq("sender_role", "dietitian")
        .is("read_at", null);
    })();
  }, [user]);

  useEffect(() => {
    if (!clientId) return;
    const channel = supabase
      .channel(`messages:${clientId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `client_id=eq.${clientId}` },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!clientId || !user || !text.trim()) return;
    setSending(true);
    const payload = {
      client_id: clientId,
      sender_id: user.id,
      sender_role: "client",
      content: text.trim(),
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const { enqueue } = await import("@/lib/outbox");
      await enqueue({ table: "messages", op: "insert", payload });
      // Optimistic local echo so the user sees their message
      setMessages((prev) => [
        ...prev,
        {
          id: `pending-${Date.now()}`,
          client_id: clientId,
          sender_id: user.id,
          sender_role: "client",
          content: payload.content,
          created_at: new Date().toISOString(),
          read_at: null,
          attachment_type: "pending",
        },
      ]);
      setText("");
      setSending(false);
      toast.message("Çevrimdışı — bağlantı gelince gönderilecek.");
      return;
    }

    const { error } = await supabase.from("messages").insert(payload);
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");

    // Push to dietitian/admin staff (non-blocking)
    void (async () => {
      try {
        const { data: staff } = await supabase
          .from("user_roles")
          .select("user_id")
          .in("role", ["dietitian", "super_admin"]);
        const ids = (staff ?? []).map((s) => s.user_id).filter(Boolean);
        if (ids.length === 0) return;
        const { sendPush } = await import("@/lib/push");
        await sendPush({
          user_ids: ids,
          type: "new_message",
          title: "Danışandan yeni mesaj",
          body: payload.content.length > 80 ? payload.content.slice(0, 77) + "..." : payload.content,
          url: "/admin/sohbet",
          tag: `chat-client-${clientId}`,
        });
      } catch (_) { /* ignore */ }
    })();
  };

  if (!clientId) {
    return (
      <main className="mx-auto max-w-md px-4 pt-6">
        <h1 className="mb-3 text-xl font-bold">Sohbet</h1>
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Diyetisyeniniz sizi sisteme ekledikten sonra mesajlaşabilirsiniz.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex h-[calc(100vh-5rem)] max-w-md flex-col px-4 pt-6">
      <h1 className="mb-3 text-xl font-bold">Sohbet</h1>
      <div className="flex-1 overflow-y-auto rounded-2xl border border-border bg-card p-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Henüz mesaj yok. İlk mesajı gönderin 👋</p>
        ) : (
          <ul className="space-y-2">
            {messages.map((m) => {
              const mine = m.sender_role === "client";
              const isSystem = !!m.attachment_type && m.attachment_type.startsWith("system_");
              return (
                <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                    isSystem
                      ? "border border-dashed border-brand/40 bg-brand/5 text-foreground"
                      : mine ? "bg-brand text-brand-foreground" : "bg-muted"
                  }`}>
                    {isSystem && (
                      <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold text-brand">
                        <Sparkles className="h-3 w-3" /> Otomatik özet
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    <p className={`mt-1 text-[10px] ${isSystem ? "text-muted-foreground" : mine ? "text-brand-foreground/70" : "text-muted-foreground"}`}>
                      {new Date(m.created_at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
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
        className="mt-3 flex gap-2"
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mesaj yaz..." />
        <Button type="submit" size="icon" disabled={sending || !text.trim()} aria-label="Gönder">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </main>
  );
}
