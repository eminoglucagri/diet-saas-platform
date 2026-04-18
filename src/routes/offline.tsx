import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { WifiOff, RefreshCw, CloudOff, CheckCircle2 } from "lucide-react";
import { subscribeOutbox, flushOutbox, type FlushResult } from "@/lib/outbox";

export const Route = createFileRoute("/offline")({
  head: () => ({ meta: [{ title: "Çevrimdışı" }, { name: "robots", content: "noindex" }] }),
  component: OfflinePage,
});

function OfflinePage() {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [flushing, setFlushing] = useState(false);
  const [lastResult, setLastResult] = useState<FlushResult | null>(null);

  useEffect(() => {
    const unsub = subscribeOutbox(setPending);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsub();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  async function handleSync() {
    setFlushing(true);
    try {
      const r = await flushOutbox();
      setLastResult(r);
    } finally {
      setFlushing(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6 text-center">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            online ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"
          }`}
        >
          {online ? <CheckCircle2 className="h-8 w-8" /> : <WifiOff className="h-8 w-8" />}
        </div>

        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {online ? "Bağlantın geri geldi" : "Çevrimdışısın"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {online
              ? "Bekleyen kayıtlar otomatik olarak senkronize ediliyor."
              : "İnternetin yokken bile öğün, su ve mesajları kaydedebilirsin. Bağlantın gelince otomatik gönderilir."}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 text-left">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <CloudOff className="h-4 w-4 text-muted-foreground" />
              <span>Bekleyen kayıt</span>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums">
              {pending}
            </span>
          </div>
          {lastResult && (
            <p className="mt-3 text-xs text-muted-foreground">
              Son senkron: {lastResult.succeeded} başarılı, {lastResult.failed} başarısız,{" "}
              {lastResult.remaining} kaldı.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            onClick={handleSync}
            disabled={flushing || pending === 0 || !online}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${flushing ? "animate-spin" : ""}`} />
            {flushing ? "Senkronlanıyor…" : "Şimdi senkronize et"}
          </button>
          <button
            onClick={() => location.reload()}
            className="inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Tekrar dene
          </button>
          <Link
            to="/panel"
            className="inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Panele git
          </Link>
        </div>
      </div>
    </div>
  );
}
