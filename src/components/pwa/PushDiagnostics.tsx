import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isPushSupported, getCurrentSubscription } from "@/lib/push";

type Check = { label: string; ok: boolean | null; detail?: string };

export function PushDiagnostics() {
  const [checks, setChecks] = useState<Check[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);

  async function run() {
    const list: Check[] = [];

    // 1) HTTPS
    const isHttps = typeof window !== "undefined" && window.location.protocol === "https:";
    list.push({ label: "HTTPS bağlantısı", ok: isHttps });

    // 2) PWA standalone mode (iOS şartı)
    const standalone =
      typeof window !== "undefined" &&
      ((window.matchMedia?.("(display-mode: standalone)").matches ?? false) ||
        // iOS Safari özel:
        (navigator as unknown as { standalone?: boolean }).standalone === true);
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/.test(ua);
    list.push({
      label: "Ana ekrana eklenmiş (PWA)",
      ok: standalone,
      detail: isIOS && !standalone ? "iOS'ta zorunlu — Paylaş → Ana Ekrana Ekle" : undefined,
    });

    // 3) Push API
    list.push({ label: "Push API destekleniyor", ok: isPushSupported() });

    // 4) Bildirim izni
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    list.push({
      label: "Bildirim izni",
      ok: perm === "granted",
      detail: `Durum: ${perm}`,
    });

    // 5) Service Worker kayıtlı
    let regOk = false;
    let regScope = "";
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      regOk = !!reg;
      regScope = reg?.scope ?? "";
    }
    list.push({
      label: "Service Worker kayıtlı",
      ok: regOk,
      detail: regScope ? `Scope: ${regScope}` : "Henüz kayıt edilmemiş",
    });

    // 6) Push subscription
    let subOk = false;
    let subEndpoint = "";
    try {
      const sub = await getCurrentSubscription();
      subOk = !!sub;
      subEndpoint = sub?.endpoint.slice(0, 60) ?? "";
    } catch (e) {
      setLastError((e as Error).message);
    }
    list.push({
      label: "Push aboneliği aktif",
      ok: subOk,
      detail: subEndpoint || "Abonelik yok",
    });

    // 7) Tarayıcı/cihaz bilgisi
    list.push({ label: "User Agent", ok: null, detail: ua.slice(0, 100) });

    setChecks(list);
  }

  useEffect(() => {
    void run();
    const handler = () => void run();
    window.addEventListener("push-diagnostics-refresh", handler);
    return () => window.removeEventListener("push-diagnostics-refresh", handler);
  }, []);

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Bildirim Teşhis</h2>
        <Button size="sm" variant="ghost" onClick={() => void run()}>
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>
      <ul className="space-y-2 text-xs">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-2">
            {c.ok === true ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            ) : c.ok === false ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <div className="flex-1 break-words">
              <p className="font-medium">{c.label}</p>
              {c.detail && (
                <p className="mt-0.5 text-[11px] text-muted-foreground break-all">
                  {c.detail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {lastError && (
        <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-[11px] text-destructive break-words">
          <strong>Son hata:</strong> {lastError}
        </div>
      )}
    </section>
  );
}
