// PWA service worker registration — SSR/iframe safe.
//
// Rules:
// - Never register inside an iframe (Lovable preview).
// - Never register on a Lovable preview host.
// - Aggressively unregister any old SW in those contexts so stale builds don't take over.
// - In production (published domain), register with `prompt` strategy and toast the user
//   when a new version is ready.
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
    h.includes("lovableproject.com") ||
    h.includes("lovable.app") === false && h.endsWith(".lovable.dev")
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

export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  // Always strip SW + caches in iframe / preview to keep editor preview clean.
  if (inIframe() || isPreviewHost()) {
    void unregisterAll();
    return;
  }

  // Production registration via vite-plugin-pwa's virtual module.
  // Dynamic import so the virtual module isn't required at build time on non-PWA builds.
  void (async () => {
    try {
      // Hide the specifier from Vite's static import analysis — the virtual
      // module only exists in production builds where vite-plugin-pwa runs.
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
          toast.success("Çevrimdışı kullanıma hazır", {
            description: "İnternet olmasa bile temel özellikler çalışır.",
          });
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
