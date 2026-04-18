// Cron-triggered: runs every 15 minutes, sends push reminders for appointments
// that start in ~60 minutes. Idempotent via the notification_log table.
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/hooks/appointment-reminders-push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization");
        const token = authHeader?.replace("Bearer ", "");
        if (!token) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const supabase = createClient(import.meta.env.VITE_SUPABASE_URL!, token, {
          auth: { autoRefreshToken: false, persistSession: false },
        });

        // Window: appointments starting between now+50min and now+70min
        const now = new Date();
        const windowStart = new Date(now.getTime() + 50 * 60_000);
        const windowEnd = new Date(now.getTime() + 70 * 60_000);
        const today = now.toISOString().slice(0, 10);

        const { data: appts, error } = await supabase
          .from("appointments")
          .select("id, client_id, client_name, appointment_date, start_time, type, meeting_link")
          .eq("appointment_date", today)
          .eq("status", "confirmed")
          .not("client_id", "is", null);

        if (error) {
          console.error("[appointment-reminders-push] query failed", error);
          return new Response(JSON.stringify({ ok: false, error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        let sent = 0;
        for (const appt of appts ?? []) {
          const [hh, mm] = (appt.start_time as string).split(":").map(Number);
          const apptStart = new Date(now);
          apptStart.setHours(hh, mm, 0, 0);
          if (apptStart < windowStart || apptStart >= windowEnd) continue;

          // Find user_id
          const { data: client } = await supabase
            .from("clients")
            .select("user_id")
            .eq("id", appt.client_id!)
            .maybeSingle();
          if (!client?.user_id) continue;

          // Idempotency: skip if already logged today
          const { data: prior } = await supabase
            .from("notification_log")
            .select("id")
            .eq("user_id", client.user_id)
            .eq("notification_type", "appointment_reminder")
            .gte("created_at", `${today}T00:00:00Z`)
            .ilike("title", `%${appt.start_time.slice(0, 5)}%`)
            .limit(1);
          if (prior && prior.length > 0) continue;

          const time = appt.start_time.slice(0, 5);
          await supabase.functions.invoke("send-push", {
            body: {
              user_id: client.user_id,
              type: "appointment_reminder",
              title: `Randevu hatırlatması · ${time}`,
              body:
                appt.type === "online"
                  ? "Yaklaşık 1 saat sonra online görüşmen var."
                  : "Yaklaşık 1 saat sonra yüz yüze randevun var.",
              url: appt.type === "online" && appt.meeting_link ? appt.meeting_link : "/panel",
              tag: `appt-reminder-${appt.id}`,
              ignore_quiet_hours: true,
            },
          });
          sent++;
        }

        return new Response(JSON.stringify({ ok: true, sent, scanned: appts?.length ?? 0 }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
