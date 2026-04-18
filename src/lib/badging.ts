// App Badging API helper — sets the unread badge on the app icon
// Supported on Chrome/Edge desktop & Android, and iOS 16.4+ when installed.

type Navigator2 = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function isBadgingSupported() {
  if (typeof navigator === "undefined") return false;
  return "setAppBadge" in navigator;
}

export async function setBadge(count: number) {
  if (typeof navigator === "undefined") return;
  const n = navigator as Navigator2;
  try {
    if (count > 0) await n.setAppBadge?.(count);
    else await n.clearAppBadge?.();
  } catch {
    // ignore — silent on unsupported
  }
}

export async function clearBadge() {
  if (typeof navigator === "undefined") return;
  const n = navigator as Navigator2;
  try {
    await n.clearAppBadge?.();
  } catch {
    // ignore
  }
}
