import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarDays, Check, X, Video, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { generateJitsiMeetLink } from "@/lib/jitsi";

export const Route = createFileRoute("/admin/randevular/")({
  component: AppointmentsPage,
});

function AppointmentsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("all");

  async function load() {
    const { data } = await supabase.from("appointments").select("*").order("appointment_date").order("start_time");
    setItems(data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function setStatus(id: string, status: "pending" | "confirmed" | "completed" | "cancelled") {
    const appt = items.find((i) => i.id === id);
    const update: Record<string, unknown> = { status };

    // Auto-generate Jitsi Meet link when confirming an online appointment without one
    if (status === "confirmed" && appt?.type === "online" && !appt?.meeting_link) {
      update.meeting_link = generateJitsiMeetLink();
    }

    const { error } = await supabase.from("appointments").update(update).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "confirmed" && update.meeting_link ? "Onaylandı, Jitsi linki oluşturuldu" : "Güncellendi");
    load();
  }

  async function regenerateLink(id: string) {
    const link = generateJitsiMeetLink();
    const { error } = await supabase.from("appointments").update({ meeting_link: link }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Yeni Jitsi linki oluşturuldu");
    load();
  }

  async function copyLink(link: string) {
    await navigator.clipboard.writeText(link);
    toast.success("Görüşme linki kopyalandı");
  }

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Randevular</h1>
        <p className="text-sm text-muted-foreground">{items.length} randevu</p>
      </div>

      <div className="flex gap-2">
        {[
          { v: "all", l: "Tümü" },
          { v: "pending", l: "Bekliyor" },
          { v: "confirmed", l: "Onaylı" },
          { v: "completed", l: "Tamamlandı" },
          { v: "cancelled", l: "İptal" },
        ].map((f) => (
          <button key={f.v} onClick={() => setFilter(f.v)} className={`rounded-full px-3 py-1 text-sm ${filter === f.v ? "bg-brand text-brand-foreground" : "bg-muted hover:bg-muted/80"}`}>
            {f.l}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {filtered.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand/10">
                  <CalendarDays className="h-5 w-5 text-brand" />
                </div>
                <div>
                  <p className="font-medium">{a.client_name}</p>
                  <p className="text-xs text-muted-foreground">{a.appointment_date} · {a.start_time} · {a.type === "online" ? "Online" : "Yüz yüze"}</p>
                  <p className="text-xs text-muted-foreground">{a.client_phone} · {a.client_email}</p>
                  {a.meeting_link && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <Video className="h-3.5 w-3.5 text-brand" />
                      <a href={a.meeting_link} target="_blank" rel="noreferrer" className="truncate text-xs text-brand hover:underline">
                        {a.meeting_link.replace("https://", "")}
                      </a>
                      <button onClick={() => copyLink(a.meeting_link)} className="text-muted-foreground hover:text-foreground">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-1 text-xs ${
                  a.status === "confirmed" ? "bg-brand/10 text-brand" :
                  a.status === "pending" ? "bg-amber-500/10 text-amber-700" :
                  a.status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
                }`}>{a.status}</span>
                {a.status === "pending" && (
                  <>
                    <Button size="sm" onClick={() => setStatus(a.id, "confirmed")}><Check className="h-4 w-4" /></Button>
                    <Button size="sm" variant="outline" onClick={() => setStatus(a.id, "cancelled")}><X className="h-4 w-4" /></Button>
                  </>
                )}
                {a.status === "confirmed" && a.type === "online" && (
                  <Button size="sm" variant="outline" onClick={() => regenerateLink(a.id)} title="Yeni link üret">
                    <Video className="mr-1 h-3.5 w-3.5" /> Yeni link
                  </Button>
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && <li className="p-12 text-center text-sm text-muted-foreground">Randevu yok.</li>}
        </ul>
      </div>
    </div>
  );
}
