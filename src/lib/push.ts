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
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/**
 * iOS Safari'de Notification.requestPermission() Promise'i bazen resolve olmuyor.
 * Hem callback hem Promise API'sini deneyip, yanı sıra Notification.permission'ı
 * polling ile takip edip yarış halinde çözüyoruz.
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

    // 1) Polling — izin değişirse hemen yakala (iOS bug için kritik)
    const initial = Notification.permission;
    const poll = setInterval(() => {
      const cur = Notification.permission;
      if (cur !== initial && cur !== "default") finish(cur);
    }, 300);

    // 2) Promise + callback API — iOS bazılarında biri çalışmıyor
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

    // 3) Hard timeout
    const killer = setTimeout(() => {
      // Son bir kez kontrol et — kullanıcı izin vermiş olabilir
      const cur = Notification.permission;
      if (cur !== "default") finish(cur);
      else
        finish(
          "error",
          new Error(
            "İzin isteği yanıt vermedi. Sayfayı yenileyip 'Bildirimleri aç' butonuna tekrar basın.",
          ),
        );
    }, timeoutMs);
  });
}

export async function subscribePush(userId: string): Promise<PushSubscription | null> {
  console.log("[push] subscribe start", { userId, ua: navigator.userAgent });

  if (!isPushSupported()) {
    console.warn("[push] not supported");
    throw new Error("Push notifications bu cihazda desteklenmiyor.");
  }

  // Service worker GERÇEKTEN kayıtlı mı kontrol et — yoksa subscribe sessizce takılır.
  // Kayıt yarış halindeyse 8 saniyeye kadar bekle.
  let existingReg = await navigator.serviceWorker.getRegistration();
  if (!existingReg) {
    console.log("[push] no SW yet, waiting up to 8s for registration...");
    for (let i = 0; i < 16 && !existingReg; i++) {
      await new Promise((r) => setTimeout(r, 500));
      existingReg = await navigator.serviceWorker.getRegistration();
    }
  }
  console.log("[push] existing registration?", !!existingReg, existingReg?.scope);
  if (!existingReg) {
    // Son çare: ready'yi kısa timeout ile bekle (bazen getRegistration boş döner ama ready çözer)
    try {
      existingReg = await withTimeout(navigator.serviceWorker.ready, 5000, "Service worker bekleme");
    } catch {
      throw new Error(
        "Service worker henüz hazır değil. Lütfen sayfayı yenileyip 5-10 saniye bekleyin ve tekrar deneyin. (Uygulamayı ana ekran kısayolundan açtığınızdan emin olun.)",
      );
    }
  }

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

  let reg: ServiceWorkerRegistration;
  try {
    reg = await withTimeout(navigator.serviceWorker.ready, 10000, "Service worker");
    console.log("[push] sw ready, scope:", reg.scope);
  } catch (err) {
    console.error("[push] sw ready failed", err);
    throw new Error("Service worker hazır değil. Sayfayı yenileyip tekrar deneyin.");
  }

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

  const p256dh = arrayBufferToBase64(sub.getKey("p256dh"));
  const auth = arrayBufferToBase64(sub.getKey("auth"));
  console.log("[push] keys ready", { p256dhLen: p256dh.length, authLen: auth.length });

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
