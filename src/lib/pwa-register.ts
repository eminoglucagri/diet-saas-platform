// PWA: only manifest-based "Add to Home Screen". No service worker for now —
// vite-plugin-pwa interferes with TanStack Start's SSR hydration.
export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  // Aggressively unregister any previously installed SW so old builds don't take over.
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});
}
