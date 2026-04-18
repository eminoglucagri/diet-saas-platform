// Web Push notification sender — VAPID-signed.
// Called by:
//   - Frontend (admin actions: appointment confirmed/cancelled, manual)
//   - Cron hooks (appointment reminders, weekly summary)
// Body: { user_id?: string, user_ids?: string[], type: string, title: string, body?: string, url?: string, tag?: string }
import webpush from "https://esm.sh/web-push@3.6.7";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { corsHeaders } from "../_shared/cors.ts";

const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:noreply@example.com";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

type PrefKey =
  | "appointment_reminders"
  | "new_messages"
  | "weekly_summary"
  | "motivational"
  | "meal_reminders";

const TYPE_TO_PREF: Record<string, PrefKey> = {
  appointment_confirmed: "appointment_reminders",
  appointment_reminder: "appointment_reminders",
  appointment_cancelled: "appointment_reminders",
  new_message: "new_messages",
  weekly_summary: "weekly_summary",
  motivational: "motivational",
  meal_reminder: "meal_reminders",
};

function isInQuietHours(start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return false;
  if (startMin < endMin) return minutes >= startMin && minutes < endMin;
  // crosses midnight (e.g. 22:00 → 07:00)
  return minutes >= startMin || minutes < endMin;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
      return new Response(
        JSON.stringify({ error: "VAPID keys not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = await req.json();
    const userIds: string[] = body.user_ids
      ? body.user_ids
      : body.user_id
        ? [body.user_id]
        : [];
    if (userIds.length === 0) {
      return new Response(JSON.stringify({ error: "user_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const type: string = body.type ?? "generic";
    const prefKey = TYPE_TO_PREF[type];
    const title: string = body.title ?? "Bildirim";
    const payloadBody: string = body.body ?? "";
    const url: string = body.url ?? "/panel";
    const tag: string | undefined = body.tag;
    const ignoreQuietHours: boolean = Boolean(body.ignore_quiet_hours);

    let totalSent = 0;
    let totalFailed = 0;
    const expiredEndpoints: string[] = [];

    for (const userId of userIds) {
      // Check preferences
      const { data: pref } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (pref && prefKey && pref[prefKey] === false) {
        await supabase.from("notification_log").insert({
          user_id: userId,
          notification_type: type,
          title,
          body: payloadBody,
          url,
          status: "skipped_preference",
          endpoint_count: 0,
        });
        continue;
      }

      if (
        !ignoreQuietHours &&
        pref &&
        isInQuietHours(pref.quiet_hours_start, pref.quiet_hours_end)
      ) {
        await supabase.from("notification_log").insert({
          user_id: userId,
          notification_type: type,
          title,
          body: payloadBody,
          url,
          status: "skipped_quiet_hours",
          endpoint_count: 0,
        });
        continue;
      }

      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", userId);

      if (!subs || subs.length === 0) {
        await supabase.from("notification_log").insert({
          user_id: userId,
          notification_type: type,
          title,
          body: payloadBody,
          url,
          status: "no_subscription",
          endpoint_count: 0,
        });
        continue;
      }

      let userSent = 0;
      let userFailed = 0;
      const errs: string[] = [];

      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({ title, body: payloadBody, url, tag }),
            { TTL: 60 * 60 * 24 },
          );
          userSent++;
        } catch (err) {
          const e = err as { statusCode?: number; body?: string; message?: string };
          if (e.statusCode === 404 || e.statusCode === 410) {
            expiredEndpoints.push(sub.endpoint);
          }
          userFailed++;
          errs.push(`${e.statusCode ?? "?"}: ${e.message ?? "unknown"}`);
        }
      }

      totalSent += userSent;
      totalFailed += userFailed;

      await supabase.from("notification_log").insert({
        user_id: userId,
        notification_type: type,
        title,
        body: payloadBody,
        url,
        status: userSent > 0 ? "sent" : "failed",
        error_message: errs.length > 0 ? errs.slice(0, 3).join(" | ") : null,
        endpoint_count: userSent,
      });
    }

    // Cleanup expired subscriptions
    if (expiredEndpoints.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("endpoint", expiredEndpoints);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        sent: totalSent,
        failed: totalFailed,
        cleaned: expiredEndpoints.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const e = err as Error;
    console.error("[send-push] error", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
