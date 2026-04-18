import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  isPushSupported,
  getNotificationPermission,
  getCurrentSubscription,
  subscribePush,
} from "@/lib/push";

const DISMISS_KEY = "notif_prompt_dismissed_at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 gün

/**
 * Panele ilk girişte kullanıcıdan bildirim izni ister.
 * - Push desteklenmiyorsa hiç gösterilmez.
 * - İzin zaten verilmiş veya reddedilmişse gösterilmez.
 * - Zaten abone ise gösterilmez.
 * - "Şimdi değil" denirse 7 gün boyunca tekrar gösterilmez.
 */
export function NotificationPermissionPrompt({ userId }: { userId: string }) {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isPushSupported()) return;
    if (getNotificationPermission() !== "default") return;

    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (dismissed && Date.now() - Number(dismissed) < DISMISS_TTL_MS) return;

    void (async () => {
      const sub = await getCurrentSubscription();
      if (sub) return;
      // Küçük bir gecikme — sayfa yüklendikten sonra göster
      setTimeout(() => setShow(true), 1200);
    })();
  }, []);

  function handleDismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setShow(false);
  }

  async function handleEnable() {
    setLoading(true);
    try {
      await subscribePush(userId);
      toast.success("Bildirimler açıldı 🎉");
      setShow(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (!show) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 px-4 md:bottom-6 md:left-auto md:right-6 md:px-0">
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl ring-1 ring-brand/10 md:max-w-sm">
        <div className="relative p-4">
          <button
            onClick={handleDismiss}
            aria-label="Kapat"
            className="absolute right-2 top-2 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10">
              <Bell className="h-5 w-5 text-brand" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold">Bildirimleri açar mısın?</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Randevu hatırlatmaları, diyetisyenin mesajları ve haftalık özetler için
                önemli güncellemeleri kaçırma.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              className="flex-1"
              onClick={handleDismiss}
              disabled={loading}
            >
              Şimdi değil
            </Button>
            <Button size="sm" className="flex-1" onClick={handleEnable} disabled={loading}>
              {loading ? "Açılıyor..." : "Bildirimleri aç"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
