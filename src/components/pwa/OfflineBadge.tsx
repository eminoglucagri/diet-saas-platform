// Small floating indicator that shows when the app is offline OR has pending
// outbox items. Mounted globally inside /panel so clients always see sync state.
import { useEffect, useState } from "react";
import { CloudOff, CloudUpload, WifiOff } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { subscribeOutbox } from "@/lib/outbox";

export function OfflineBadge() {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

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

  if (online && pending === 0) return null;

  const label = !online
    ? "Çevrimdışısın"
    : pending === 1
      ? "1 kayıt gönderiliyor"
      : `${pending} kayıt gönderiliyor`;

  const Icon = !online ? WifiOff : pending > 0 ? CloudUpload : CloudOff;

  return (
    <Link
      to="/offline"
      className="fixed bottom-4 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur transition-colors hover:bg-card"
      aria-live="polite"
    >
      <Icon className={`h-3.5 w-3.5 ${pending > 0 && online ? "animate-pulse" : ""}`} />
      <span>{label}</span>
      {pending > 0 && (
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
          {pending}
        </span>
      )}
    </Link>
  );
}
