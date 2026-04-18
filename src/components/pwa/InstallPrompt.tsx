import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const DISMISS_KEY = "pwa-install-dismissed-at";
const DISMISS_DAYS = 7;

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !/Windows/.test(ua);
}

function recentlyDismissed(): boolean {
  try {
    const v = localStorage.getItem(DISMISS_KEY);
    if (!v) return false;
    const ts = Number(v);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function rememberDismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/**
 * Floating "Install app" button + iOS instructions modal.
 * - Hides when already installed.
 * - Hides when dismissed in the last 7 days.
 * - Hides inside iframes / preview hosts.
 */
export function InstallPrompt() {
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandalone()) return;
    if (recentlyDismissed()) return;

    // Hide on preview / iframe (PWA installs aren't useful there anyway).
    try {
      if (window.self !== window.top) return;
    } catch {
      return;
    }
    const host = window.location.hostname;
    if (host.includes("id-preview--") || host.includes("lovableproject.com")) return;

    const onBip = (e: Event) => {
      e.preventDefault();
      setBip(e as BIPEvent);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onBip);

    // iOS doesn't fire beforeinstallprompt — show iOS path manually.
    if (isIOS()) setVisible(true);

    const onInstalled = () => {
      setVisible(false);
      setBip(null);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible) return null;

  const handleInstall = async () => {
    if (bip) {
      await bip.prompt();
      const choice = await bip.userChoice;
      if (choice.outcome === "dismissed") rememberDismiss();
      setBip(null);
      setVisible(false);
      return;
    }
    if (isIOS()) {
      setShowIosHelp(true);
      return;
    }
  };

  const handleDismiss = () => {
    rememberDismiss();
    setVisible(false);
  };

  return (
    <>
      <div className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-3 md:bottom-4 print:hidden">
        <div className="flex w-full max-w-md items-center gap-3 rounded-xl border border-border bg-background/95 p-3 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Download className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Uygulamayı yükle</div>
            <div className="truncate text-xs text-muted-foreground">
              Telefonuna ekle, hızlı eriş, çevrimdışı kullan.
            </div>
          </div>
          <Button size="sm" onClick={handleInstall}>
            Yükle
          </Button>
          <Button size="icon" variant="ghost" onClick={handleDismiss} aria-label="Kapat">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Dialog open={showIosHelp} onOpenChange={setShowIosHelp}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>iPhone'a yükle</DialogTitle>
            <DialogDescription>
              Safari'de bu adımları izle:
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                1
              </span>
              <span>
                Alt menüden <Share className="inline h-4 w-4" /> <strong>Paylaş</strong> simgesine
                dokun.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                2
              </span>
              <span>
                Açılan listede <strong>"Ana Ekrana Ekle"</strong> seçeneğine dokun.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                3
              </span>
              <span>
                Sağ üstten <strong>"Ekle"</strong> ile onayla. Uygulama ana ekranında belirir.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
