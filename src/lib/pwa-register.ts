// PWA service worker registration — SSR/iframe safe.
//
// Rules:
// - Never register inside an iframe (Lovable preview).
// - Never register on a Lovable PREVIEW host (id-preview-- / lovableproject.com).
// - DO register on the published app (*.lovable.app) and custom domains.
// - Aggressively unregister any old SW in iframe/preview so stale builds don't take over.
import { toast } from "sonner";

function inIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch {
    return true;
  }
}

function isPreviewHost(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  // Yalnızca gerçek preview/editor host'ları:
  return (
    h.includes("id-preview--") ||
    h.endsWith(".lovableproject.com") ||
    h.endsWith(".lovable.dev")
  );
  // NOT: *.lovable.app (yayınlanmış uygulama) ve custom domain'ler PWA için uygun.
}

async function unregisterAll() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    /* ignore */
  }
}

export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  // Always strip SW + caches in iframe / preview to keep editor preview clean.
  if (inIframe() || isPreviewHost()) {
    void unregisterAll();
    return;
  }

  // Production registration via vite-plugin-pwa's virtual module.
  void (async () => {
    try {
      const mod = "virtual:pwa-" + "register";
      const { registerSW } = (await import(/* @vite-ignore */ mod)) as {
        registerSW: (opts: {
          immediate?: boolean;
          onNeedRefresh?: () => void;
          onOfflineReady?: () => void;
          onRegisterError?: (error: unknown) => void;
        }) => (reload?: boolean) => Promise<void>;
      };
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          toast("Yeni sürüm hazır", {
            description: "Uygulamayı yenilemek ister misin?",
            duration: 10000,
            action: {
              label: "Yenile",
              onClick: () => updateSW(true),
            },
          });
        },
        onOfflineReady() {
          console.log("[pwa] offline ready");
        },
        onRegisterError(error: unknown) {
          console.warn("[pwa] register error", error);
        },
      });
    } catch (e) {
      console.warn("[pwa] register skipped", e);
    }
  })();
}
