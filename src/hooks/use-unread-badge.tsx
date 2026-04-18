import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { setBadge, clearBadge } from "@/lib/badging";

/**
 * Tracks unread messages for the signed-in user (client or staff)
 * and reflects the count on the app icon via the Badging API.
 */
export function useUnreadBadge() {
  const { user, isStaff } = useAuth();

  useEffect(() => {
    if (!user) {
      void clearBadge();
      return;
    }

    let cancelled = false;
    let clientId: string | null = null;

    async function refresh() {
      // For clients: count messages from staff that are unread.
      // For staff: count messages from clients across all conversations that are unread.
      let query = supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);

      if (isStaff) {
        query = query.eq("sender_role", "client");
      } else {
        if (!clientId) {
          const { data } = await supabase
            .from("clients")
            .select("id")
            .eq("user_id", user!.id)
            .maybeSingle();
          clientId = data?.id ?? null;
          if (!clientId) {
            void clearBadge();
            return;
          }
        }
        query = query.eq("client_id", clientId).neq("sender_role", "client");
      }

      const { count } = await query;
      if (!cancelled) void setBadge(count ?? 0);
    }

    void refresh();

    const channel = supabase
      .channel(`badge-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [user, isStaff]);
}
