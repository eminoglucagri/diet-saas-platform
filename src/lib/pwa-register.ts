// PWA service worker registration.
// In dev / preview / iframe: aggressively unregister any existing SW and bail.
// In production: register the SW directly via navigator.serviceWorker (no virtual module).
export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const host = window.location.hostname;
  const isPreviewHost =
    host.includes("lovableproject.com") ||
    host.includes("id-preview");

  if (import.meta.env.DEV || isPreviewHost || isInIframe) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
    return;
  }

  // Production: vite-plugin-pwa emits /sw.js at build time.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
