// PWA service worker registration with strict iframe / preview-host guards.
// Only activates in the published deployment so Lovable's preview iframe stays clean.
export function registerPwa() {
  if (typeof window === "undefined") return;

  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const host = window.location.hostname;
  const isPreviewHost =
    host.includes("id-preview--") ||
    host.includes("lovableproject.com") ||
    host.includes("lovable.app") && host.includes("id-preview");

  // In preview/iframe: aggressively unregister any existing SWs and bail.
  if (isPreviewHost || isInIframe || import.meta.env.DEV) {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      }).catch(() => {});
    }
    return;
  }

  // Production only — dynamic import so dev bundle stays clean.
  // Use a runtime-computed specifier + @vite-ignore so Vite/SSR doesn't try to resolve the virtual module.
  const spec = /* @vite-ignore */ "virtual:" + "pwa-register";
  import(/* @vite-ignore */ spec)
    .then((mod: { registerSW?: (opts?: { immediate?: boolean }) => void }) => {
      mod.registerSW?.({ immediate: true });
    })
    .catch(() => {
      // virtual module unavailable in some build modes; ignore
    });
}
