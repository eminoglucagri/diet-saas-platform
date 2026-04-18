// PWA service worker registration — SSR/iframe safe.
//
// Rules:
// - Never register inside an iframe (Lovable preview).
// - Never register on Lovable preview/editor hosts.
// - DO register on published apps and custom domains.
// - Self-healing: if vite-plugin-pwa virtual module fails, register /sw.js directly.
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
  return (
    h.includes("id-preview--") ||
    h.endsWith(".lovableproject.com") ||
    h.endsWith(".lovable.dev")
  );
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

/** Direct fallback registration — used if virtual:pwa-register fails. */
async function registerDirectFallback(): Promise<ServiceWorkerRegistration | null> {
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    console.log("[pwa] direct /sw.js registered, scope:", reg.scope);
    return reg;
  } catch (e) {
    console.error("[pwa] direct /sw.js register failed", e);
    return null;
  }
}

export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) {
    console.warn("[pwa] serviceWorker not in navigator");
    return;
  }

  if (inIframe() || isPreviewHost()) {
    console.log("[pwa] preview/iframe — skipping SW, cleaning up old registrations");
    void unregisterAll();
    return;
  }

  console.log("[pwa] production registration starting on", window.location.hostname);

  void (async () => {
    let registered = false;

    // Try the virtual module first (vite-plugin-pwa wires update prompts here)
    try {
      const mod = "virtual:pwa-" + "register";
      const { registerSW } = (await import(/* @vite-ignore */ mod)) as {
        registerSW: (opts: {
          immediate?: boolean;
          onNeedRefresh?: () => void;
          onOfflineReady?: () => void;
          onRegistered?: (r: ServiceWorkerRegistration | undefined) => void;
          onRegisterError?: (error: unknown) => void;
        }) => (reload?: boolean) => Promise<void>;
      };
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          toast("Yeni sürüm hazır", {
            description: "Uygulamayı yenilemek ister misin?",
            duration: 10000,
            action: { label: "Yenile", onClick: () => updateSW(true) },
          });
        },
        onOfflineReady() {
          console.log("[pwa] offline ready");
        },
        onRegistered(r) {
          registered = true;
          console.log("[pwa] virtual:pwa-register OK, scope:", r?.scope);
        },
        onRegisterError(error: unknown) {
          console.warn("[pwa] virtual register error", error);
        },
      });
    } catch (e) {
      console.warn("[pwa] virtual:pwa-register import failed, falling back", e);
    }

    // Give the virtual module up to ~2.5s to actually register, otherwise self-heal
    await new Promise((r) => setTimeout(r, 1500));
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      await new Promise((r) => setTimeout(r, 1000));
      reg = await navigator.serviceWorker.getRegistration();
    }
    if (!reg) {
      console.warn("[pwa] no SW after virtual module — direct fallback");
      await registerDirectFallback();
    } else if (!registered) {
      console.log("[pwa] SW present (likely from previous session), scope:", reg.scope);
    }
  })();
}
