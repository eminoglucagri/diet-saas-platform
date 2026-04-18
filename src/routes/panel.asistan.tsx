import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Loader2, Target, ShoppingCart, ChefHat, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/asistan")({
  component: AssistantPage,
});

type Msg = { role: "user" | "assistant"; content: string };

function AssistantPage() {
  const { user } = useAuth();
  const [activePlan, setActivePlan] = useState<{ title: string; daily_calorie_target: number | null } | null>(null);
  const [hasClient, setHasClient] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Merhaba! Ben NutriAI 👋 Diyet planın, beslenmen veya hedeflerin hakkında soru sorabilirsin." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("id").eq("user_id", user.id).maybeSingle();
      if (!c.data) { setHasClient(false); return; }
      setHasClient(true);
      const p = await supabase
        .from("diet_plans")
        .select("title,daily_calorie_target")
        .eq("client_id", c.data.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setActivePlan(p.data);
    })();
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(textArg?: string) {
    const text = (textArg ?? input).trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);

    let assistantSoFar = "";
    let assistantStarted = false;
    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        if (assistantStarted) {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        assistantStarted = true;
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-assistant`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ messages: next }),
      });

      if (resp.status === 429) { toast.error("Hız limiti, az sonra deneyin"); setBusy(false); return; }
      if (resp.status === 402) { toast.error("AI kredisi tükendi"); setBusy(false); return; }
      if (!resp.ok || !resp.body) throw new Error("Stream başlatılamadı");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, idx);
          buf = buf.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const p = JSON.parse(json);
            const c = p.choices?.[0]?.delta?.content as string | undefined;
            if (c) upsertAssistant(c);
          } catch {
            buf = line + "\n" + buf;
            break;
          }
        }
      }
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setBusy(false);
  }

  const quickActions = [
    { icon: ChefHat, label: "Bana tarif öner", prompt: "Aktif planıma uygun, kolay yapılan bir tarif önerir misin?" },
    { icon: RefreshCw, label: "Öğünümü değiştir", prompt: "Bugünkü öğle yemeğim için aynı kalori değerinde bir alternatif öner." },
    { icon: ShoppingCart, label: "Alışveriş listem", prompt: "Bu haftalık plana göre alışveriş listemde neler olmalı?" },
  ];

  return (
    <main className="mx-auto flex h-[calc(100vh-5rem)] max-w-md flex-col px-4 pt-4">
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-brand" />
        <h1 className="text-lg font-bold">NutriAI Asistan</h1>
      </div>

      {hasClient === false ? (
        <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          Henüz danışan profiliniz yok. Genel bilgi alabilirsiniz, ancak kişiselleştirilmiş öneriler için
          {" "}<Link to="/randevu" className="font-semibold underline">randevu</Link> alın.
        </div>
      ) : activePlan ? (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-brand/30 bg-brand/5 px-3 py-2 text-xs">
          <Target className="h-3.5 w-3.5 text-brand" />
          <span className="font-medium">Aktif plan:</span>
          <span className="truncate">{activePlan.title}</span>
          {activePlan.daily_calorie_target && (
            <span className="ml-auto rounded-full bg-brand/15 px-2 py-0.5 font-semibold text-brand">
              {activePlan.daily_calorie_target} kcal/gün
            </span>
          )}
        </div>
      ) : hasClient ? (
        <div className="mb-3 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          Henüz size atanmış aktif plan yok. Genel öneri alabilirsiniz; plan için diyetisyeninizle iletişime geçin.
        </div>
      ) : null}

      {messages.length <= 1 && hasClient && (
        <div className="mb-3 flex flex-wrap gap-2">
          {quickActions.map((a) => (
            <button
              key={a.label}
              onClick={() => send(a.prompt)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs hover:border-brand hover:text-brand disabled:opacity-50"
            >
              <a.icon className="h-3 w-3" /> {a.label}
            </button>
          ))}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-border bg-card p-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
              m.role === "user" ? "bg-brand text-brand-foreground" : "bg-muted"
            }`}>
              {m.content || (busy && i === messages.length - 1 ? <Loader2 className="h-4 w-4 animate-spin" /> : "")}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2 pb-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
          placeholder="Sorunu yaz..."
          disabled={busy}
          className="flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm outline-none focus:border-brand"
        />
        <Button onClick={() => send()} disabled={busy || !input.trim()} size="icon" className="rounded-full bg-brand text-brand-foreground hover:bg-brand/90">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
      <p className="pb-2 text-center text-[10px] text-muted-foreground">
        AI önerileri tıbbi tavsiye yerine geçmez.
      </p>
    </main>
  );
}
