import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Cron-triggered route: scans confirmed appointments starting within the next ~60-75 minutes
// and inserts a reminder system message into messages (idempotent via attachment_url marker).
export const Route = createFileRoute("/hooks/appointment-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization");
        if (!auth?.startsWith("Bearer ")) {
          return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
        }

        const SUPABASE_URL = process.env.SUPABASE_URL!;
        const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
        const admin = createClient(SUPABASE_URL, SERVICE, {
          auth: { autoRefreshToken: false, persistSession: false },
        });

        const now = new Date();
        const in75 = new Date(now.getTime() + 75 * 60 * 1000);
        const today = now.toISOString().slice(0, 10);
        const tomorrow = in75.toISOString().slice(0, 10);

        // Pull confirmed appointments for today/tomorrow with linked client
        const { data: appts, error } = await admin
          .from("appointments")
          .select("id,client_id,appointment_date,start_time,type,meeting_link")
          .eq("status", "confirmed")
          .in("appointment_date", Array.from(new Set([today, tomorrow])))
          .not("client_id", "is", null);

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), { status: 500 });
        }

        let sent = 0;
        for (const a of appts ?? []) {
          const startsAt = new Date(`${a.appointment_date}T${a.start_time}`);
          const diffMin = (startsAt.getTime() - now.getTime()) / 60000;
          if (diffMin < 45 || diffMin > 75) continue; // ~1 hour window

          const marker = `appointment-reminder:${a.id}`;
          // Idempotency: skip if a reminder already exists for this appointment
          const existing = await admin
            .from("messages")
            .select("id")
            .eq("client_id", a.client_id!)
            .eq("attachment_type", "system_reminder")
            .eq("attachment_url", marker)
            .limit(1)
            .maybeSingle();
          if (existing.data) continue;

          // Use client's user_id as sender_id (system messages: pretend dietitian = client owner of thread)
          // Find any dietitian/admin user_id to attribute the message
          const { data: staff } = await admin
            .from("user_roles")
            .select("user_id")
            .in("role", ["dietitian", "super_admin"])
            .limit(1)
            .maybeSingle();
          if (!staff?.user_id) continue;

          const time = a.start_time.slice(0, 5);
          const link = a.type === "online" && a.meeting_link ? `\n\nGörüşme linki: ${a.meeting_link}` : "";
          const content = `⏰ Hatırlatma: ${new Date(a.appointment_date).toLocaleDateString("tr-TR")} · ${time} randevunuz yaklaşıyor (${a.type === "online" ? "Online" : "Yüz yüze"}).${link}`;

          await admin.from("messages").insert({
            client_id: a.client_id!,
            sender_id: staff.user_id,
            sender_role: "dietitian",
            content,
            attachment_type: "system_reminder",
            attachment_url: marker,
          });
          sent++;
        }

        return new Response(JSON.stringify({ ok: true, scanned: appts?.length ?? 0, sent }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
