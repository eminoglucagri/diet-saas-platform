import { useEffect, useState } from "react";
import { Bell, BellOff, AlertCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  isPushSupported,
  getNotificationPermission,
  getCurrentSubscription,
  subscribePush,
  unsubscribePush,
  sendPush,
} from "@/lib/push";

type Prefs = {
  appointment_reminders: boolean;
  new_messages: boolean;
  weekly_summary: boolean;
  motivational: boolean;
  meal_reminders: boolean;
};

const DEFAULT_PREFS: Prefs = {
  appointment_reminders: true,
  new_messages: true,
  weekly_summary: true,
  motivational: false,
  meal_reminders: false,
};

const PREF_LABELS: Record<keyof Prefs, { label: string; desc: string }> = {
  appointment_reminders: {
    label: "Randevu hatırlatıcıları",
    desc: "Randevudan 1 saat önce ve onay/iptal mesajları",
  },
  new_messages: {
    label: "Yeni mesajlar",
    desc: "Diyetisyeniniz yazdığında bildirim alın",
  },
  weekly_summary: {
    label: "Haftalık özet",
    desc: "Pazartesi günleri haftalık ilerleme özeti",
  },
  meal_reminders: {
    label: "Öğün hatırlatıcıları",
    desc: "Plana göre öğün saatleri (yakında)",
  },
  motivational: {
    label: "Motivasyon mesajları",
    desc: "Ara sıra cesaret verici hatırlatmalar",
  },
};

export function NotificationSettings({ userId }: { userId: string }) {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission | "unsupported">("default");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    setSupported(isPushSupported());
    setPermission(getNotificationPermission());
    void (async () => {
      if (isPushSupported()) {
        const sub = await getCurrentSubscription();
        setSubscribed(!!sub);
      }
      const { data } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (data) {
        setPrefs({
          appointment_reminders: data.appointment_reminders,
          new_messages: data.new_messages,
          weekly_summary: data.weekly_summary,
          motivational: data.motivational,
          meal_reminders: data.meal_reminders,
        });
      }
    })();
  }, [userId]);

  async function handleEnable() {
    if (loading) return;
    setLoading(true);
    // Hard safety: state can never stay stuck > 45s
    const safety = setTimeout(() => {
      console.warn("[notif-settings] safety timeout — resetting loading");
      setLoading(false);
      toast.error("İşlem zaman aşımına uğradı. Lütfen tekrar deneyin.");
    }, 45000);
    try {
      await subscribePush(userId);
      await supabase
        .from("notification_preferences")
        .upsert({ user_id: userId, ...prefs }, { onConflict: "user_id" });
      setSubscribed(true);
      setPermission(getNotificationPermission());
      toast.success("Bildirimler açıldı");
      // Trigger diagnostics refresh
      window.dispatchEvent(new CustomEvent("push-diagnostics-refresh"));
    } catch (e) {
      console.error("[notif-settings] enable failed", e);
      toast.error((e as Error).message);
      setPermission(getNotificationPermission());
    } finally {
      clearTimeout(safety);
      setLoading(false);
    }
  }

  async function handleDisable() {
    setLoading(true);
    try {
      await unsubscribePush(userId);
      setSubscribed(false);
      toast.success("Bildirimler kapatıldı");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function updatePref(key: keyof Prefs, value: boolean) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    const { error } = await supabase
      .from("notification_preferences")
      .upsert({ user_id: userId, ...next }, { onConflict: "user_id" });
    if (error) {
      toast.error("Tercih kaydedilemedi");
      setPrefs(prefs);
    }
  }

  async function handleTest() {
    const res = await sendPush({
      user_id: userId,
      type: "motivational",
      title: "Test bildirimi 🎉",
      body: "Bildirimler düzgün çalışıyor!",
      url: "/panel",
      tag: "test",
      ignore_quiet_hours: true,
    });
    if (res.ok && (res.sent ?? 0) > 0) toast.success("Test bildirimi gönderildi");
    else toast.error(res.error ?? "Bildirim gönderilemedi");
  }

  if (!supported) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold">Bildirimler</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Bu cihaz/tarayıcı push bildirimlerini desteklemiyor. iOS'ta uygulamayı ana
              ekrana ekleyip oradan açtığınızda bildirimler aktifleşir.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      {!subscribed ? (
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand/10">
            <Bell className="h-7 w-7 text-brand" />
            <span className="absolute right-0 top-0 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-brand" />
            </span>
          </div>
          <h2 className="text-base font-semibold">Bildirimleri aç</h2>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            {permission === "denied"
              ? "Tarayıcı izninizi reddetmiş. Telefon ayarlarından bu sitenin bildirim iznini açıp tekrar deneyin."
              : "Randevu hatırlatmaları, diyetisyen mesajları ve haftalık özetler için bildirim al."}
          </p>
          <Button
            size="lg"
            onClick={handleEnable}
            disabled={loading || permission === "denied"}
            className="mt-4 w-full max-w-xs"
          >
            <Bell className="mr-2 h-4 w-4" />
            {loading ? "Açılıyor..." : "Bildirimleri aç"}
          </Button>
        </div>
      ) : (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 text-brand" />
            <div>
              <h2 className="text-sm font-semibold">Push bildirimleri</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Bu cihazda aktif</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={handleDisable} disabled={loading}>
            Kapat
          </Button>
        </div>
      )}

      {subscribed && (
        <>
          <div className="space-y-3 border-t border-border pt-3">
            {(Object.keys(PREF_LABELS) as Array<keyof Prefs>).map((key) => (
              <div key={key} className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <Label htmlFor={`pref-${key}`} className="text-sm font-medium">
                    {PREF_LABELS[key].label}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {PREF_LABELS[key].desc}
                  </p>
                </div>
                <Switch
                  id={`pref-${key}`}
                  checked={prefs[key]}
                  onCheckedChange={(v) => updatePref(key, v)}
                />
              </div>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 w-full"
            onClick={handleTest}
          >
            Test bildirimi gönder
          </Button>
        </>
      )}
    </section>
  );
}
