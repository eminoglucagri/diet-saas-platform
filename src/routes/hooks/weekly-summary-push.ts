// Cron-triggered: weekly summary push. Runs Mondays at 09:00.
// Sends compliance summary from last week to each active client.
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/hooks/weekly-summary-push")({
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

        // Last week's Monday
        const today = new Date();
        const lastMonday = new Date(today);
        lastMonday.setDate(today.getDate() - 7);
        const dow = lastMonday.getDay();
        const offset = dow === 0 ? -6 : 1 - dow;
        lastMonday.setDate(lastMonday.getDate() + offset);
        const weekStart = lastMonday.toISOString().slice(0, 10);

        const { data: summaries, error } = await supabase
          .from("weekly_compliance_summary")
          .select("client_id, compliance_pct, engaged_days, silent_days")
          .eq("week_start", weekStart);

        if (error) {
          console.error("[weekly-summary-push] query failed", error);
          return new Response(JSON.stringify({ ok: false, error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        let sent = 0;
        for (const s of summaries ?? []) {
          const { data: client } = await supabase
            .from("clients")
            .select("user_id, full_name")
            .eq("id", s.client_id)
            .maybeSingle();
          if (!client?.user_id) continue;

          const pct = Math.round(s.compliance_pct ?? 0);
          const emoji = pct >= 80 ? "🌟" : pct >= 50 ? "💪" : "📈";
          await supabase.functions.invoke("send-push", {
            body: {
              user_id: client.user_id,
              type: "weekly_summary",
              title: `Haftalık özet ${emoji}`,
              body: `Geçen hafta uyumun %${pct} (${s.engaged_days} aktif gün). Detayları panelden gör.`,
              url: "/panel",
              tag: `weekly-${weekStart}`,
            },
          });
          sent++;
        }

        return new Response(JSON.stringify({ ok: true, sent, week_start: weekStart }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
