// Web Push subscription management on the frontend.
// VAPID public key is exposed via VITE_VAPID_PUBLIC_KEY (publishable, not secret).
import { supabase } from "@/integrations/supabase/client";

export const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ??
  "BEzHrTNJWJe6tIfYH1ZggtffGLf-oj0clKyT3rXwTYqJlSzvbEv5PDlfJD1SoLNCgV35WjLJWBnW8Aqs6OCosiU";

export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

function arrayBufferToBase64(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return window.btoa(bin);
}

export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  return await reg.pushManager.getSubscription();
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`${label} zaman aşımına uğradı (${ms}ms)`)),
      ms,
    );
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/**
 * iOS: Notification.requestPermission() must be called SYNCHRONOUSLY inside the
 * user gesture. We call it as the very first thing — no awaits before it.
 * Some iOS builds resolve the Promise oddly, so we also poll Notification.permission.
 */
function requestPermissionRobust(timeoutMs = 30000): Promise<NotificationPermission> {
  return new Promise<NotificationPermission>((resolve, reject) => {
    let settled = false;
    const finish = (p: NotificationPermission | "error", err?: unknown) => {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearTimeout(killer);
      if (p === "error") reject(err ?? new Error("İzin isteği başarısız"));
      else resolve(p);
    };

    const initial = Notification.permission;
    const poll = setInterval(() => {
      const cur = Notification.permission;
      if (cur !== initial && cur !== "default") finish(cur);
    }, 300);

    try {
      const maybe = Notification.requestPermission((perm) => {
        finish(perm as NotificationPermission);
      });
      if (maybe && typeof (maybe as Promise<NotificationPermission>).then === "function") {
        (maybe as Promise<NotificationPermission>).then(
          (p) => finish(p),
          (e) => finish("error", e),
        );
      }
    } catch (e) {
      finish("error", e);
    }

    const killer = setTimeout(() => {
      const cur = Notification.permission;
      if (cur !== "default") finish(cur);
      else
        finish(
          "error",
          new Error("İzin isteği yanıt vermedi. Sayfayı yenileyip tekrar deneyin."),
        );
    }, timeoutMs);
  });
}

/**
 * Get an existing SW registration, or register /sw.js on the spot.
 * Self-healing: never returns null — either resolves with an active reg or throws.
 */
async function probeSwFile(): Promise<{ ok: boolean; status: number; contentType: string }> {
  try {
    const res = await fetch("/sw.js", { method: "GET", cache: "no-store" });
    const ct = res.headers.get("content-type") || "";
    // Read a tiny bit to ensure it's actually JS, not an HTML SPA fallback
    const text = await res.text();
    const looksLikeJs =
      ct.includes("javascript") ||
      text.startsWith("//") ||
      text.startsWith("/*") ||
      text.includes("importScripts") ||
      text.includes("self.") ||
      text.includes("workbox");
    return { ok: res.ok && looksLikeJs, status: res.status, contentType: ct };
  } catch (e) {
    console.error("[push] sw probe failed", e);
    return { ok: false, status: 0, contentType: "" };
  }
}

async function ensureServiceWorker(): Promise<ServiceWorkerRegistration> {
  // 1) Any existing registration?
  let reg = await navigator.serviceWorker.getRegistration();
  if (reg) {
    console.log("[push] existing SW reg, scope:", reg.scope);
  } else {
    // 2) Probe /sw.js BEFORE register — gives a clearer error if the build is old
    const probe = await probeSwFile();
    console.log("[push] /sw.js probe:", probe);
    if (!probe.ok) {
      throw new Error(
        `Service worker dosyası bulunamadı (/sw.js, HTTP ${probe.status}). ` +
          `Uygulamayı son sürüme güncellemen gerekiyor: ana ekrandaki uygulamayı silip ` +
          `tarayıcıdan tekrar "Ana Ekrana Ekle" yapmayı dene.`,
      );
    }
    // 3) Register directly
    console.log("[push] no SW yet — registering /sw.js directly");
    try {
      reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      console.log("[push] /sw.js registered, scope:", reg.scope);
    } catch (e) {
      console.error("[push] /sw.js register failed", e);
      const msg = (e as Error).message || String(e);
      throw new Error("Service worker kaydedilemedi: " + msg);
    }
  }

  // 3) Wait for it to become active (max 10s)
  if (!reg.active) {
    console.log("[push] waiting for SW to activate...");
    const installing = reg.installing || reg.waiting;
    if (installing) {
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("SW aktivasyon zaman aşımı")), 10000);
        installing.addEventListener("statechange", () => {
          if (installing.state === "activated") {
            clearTimeout(t);
            resolve();
          }
        });
      });
    } else {
      // No installing worker but no active either — fall back to ready
      try {
        reg = await withTimeout(navigator.serviceWorker.ready, 10000, "Service worker ready");
      } catch (e) {
        console.error("[push] sw ready timeout", e);
        throw new Error("Service worker aktif duruma geçemedi. Sayfayı yenileyip tekrar deneyin.");
      }
    }
  }

  console.log("[push] SW active:", !!reg.active, "scope:", reg.scope);
  return reg;
}

export async function subscribePush(userId: string): Promise<PushSubscription | null> {
  console.log("[push] subscribe start", { userId, ua: navigator.userAgent });

  if (!isPushSupported()) {
    throw new Error("Push notifications bu cihazda desteklenmiyor.");
  }

  // ============================================================
  // STEP 1 — Request permission FIRST (iOS user-gesture rule!)
  // No awaits before this in the click handler path.
  // ============================================================
  let permission: NotificationPermission = Notification.permission;
  console.log("[push] current permission:", permission);

  if (permission === "default") {
    try {
      permission = await requestPermissionRobust(30000);
      console.log("[push] permission result:", permission);
    } catch (err) {
      console.error("[push] requestPermission failed", err);
      throw err instanceof Error ? err : new Error(String(err));
    }
  }
  if (permission !== "granted") {
    throw new Error("Bildirim izni verilmedi (durum: " + permission + ").");
  }

  // ============================================================
  // STEP 2 — Ensure a service worker exists & is active
  // ============================================================
  const reg = await ensureServiceWorker();

  // ============================================================
  // STEP 3 — Subscribe via PushManager
  // ============================================================
  let sub = await reg.pushManager.getSubscription();
  console.log("[push] existing subscription?", !!sub);

  if (!sub) {
    try {
      sub = await withTimeout(
        reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        }),
        20000,
        "Push aboneliği",
      );
      console.log("[push] subscribed, endpoint:", sub.endpoint.slice(0, 60));
    } catch (err) {
      console.error("[push] pushManager.subscribe failed", err);
      const msg = (err as Error).message || String(err);
      throw new Error("Push aboneliği oluşturulamadı: " + msg);
    }
  }

  // ============================================================
  // STEP 4 — Persist to DB
  // ============================================================
  const p256dh = arrayBufferToBase64(sub.getKey("p256dh"));
  const auth = arrayBufferToBase64(sub.getKey("auth"));

  const { error } = await withTimeout(
    Promise.resolve(
      supabase.from("push_subscriptions").upsert(
        {
          user_id: userId,
          endpoint: sub.endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent.slice(0, 500),
          last_used_at: new Date().toISOString(),
        },
        { onConflict: "user_id,endpoint" },
      ),
    ),
    10000,
    "Veritabanı kaydı",
  );
  if (error) {
    console.error("[push] supabase upsert failed", error);
    throw new Error("Veritabanına kayıt başarısız: " + error.message);
  }
  console.log("[push] saved to DB OK");

  return sub;
}

export async function unsubscribePush(userId: string): Promise<void> {
  const sub = await getCurrentSubscription();
  if (sub) {
    await supabase.from("push_subscriptions").delete().match({
      user_id: userId,
      endpoint: sub.endpoint,
    });
    await sub.unsubscribe();
  }
}

/** Send a push via the edge function. Returns server response. */
export async function sendPush(payload: {
  user_id?: string;
  user_ids?: string[];
  type: string;
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  ignore_quiet_hours?: boolean;
}): Promise<{ ok: boolean; sent?: number; failed?: number; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("send-push", {
      body: payload,
    });
    if (error) return { ok: false, error: error.message };
    return data as { ok: boolean; sent: number; failed: number };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
