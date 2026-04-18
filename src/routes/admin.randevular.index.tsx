import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarDays, Check, X, Video, Copy, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { generateJitsiMeetLink } from "@/lib/jitsi";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/admin/randevular/")({
  component: AppointmentsPage,
});

function AppointmentsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [noteFor, setNoteFor] = useState<any | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  async function load() {
    const { data } = await supabase.from("appointments").select("*").order("appointment_date").order("start_time");
    setItems(data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function notifyClient(appt: any, link: string | null, kind: "confirmed" | "cancelled" = "confirmed") {
    if (!appt.client_id || !user) return;
    const time = appt.start_time.slice(0, 5);
    const date = new Date(appt.appointment_date).toLocaleDateString("tr-TR");
    const linkPart = appt.type === "online" && link ? `\n\nGörüşme linki: ${link}` : "";
    const content =
      kind === "confirmed"
        ? `✅ Randevunuz onaylandı: ${date} · ${time} (${appt.type === "online" ? "Online" : "Yüz yüze"}).${linkPart}`
        : `❌ Randevunuz iptal edildi: ${date} · ${time}. Yeni bir randevu için bizimle iletişime geçin.`;
    await supabase.from("messages").insert({
      client_id: appt.client_id,
      sender_id: user.id,
      sender_role: "dietitian",
      content,
      attachment_type: kind === "confirmed" ? "system_confirmation" : "system_cancellation",
      attachment_url: `appointment-${kind}:${appt.id}`,
    });

    // Push notification (non-blocking)
    void (async () => {
      try {
        const { data: c } = await supabase
          .from("clients")
          .select("user_id")
          .eq("id", appt.client_id)
          .maybeSingle();
        if (!c?.user_id) return;
        const { sendPush } = await import("@/lib/push");
        await sendPush({
          user_id: c.user_id,
          type: kind === "confirmed" ? "appointment_confirmed" : "appointment_cancelled",
          title: kind === "confirmed" ? "Randevunuz onaylandı ✅" : "Randevunuz iptal edildi",
          body: `${date} · ${time}${kind === "confirmed" && appt.type === "online" ? " (Online)" : ""}`,
          url: kind === "confirmed" && appt.type === "online" && link ? link : "/panel",
          tag: `appt-${kind}-${appt.id}`,
          ignore_quiet_hours: true,
        });
      } catch (_) { /* ignore */ }
    })();
  }

  async function setStatus(id: string, status: "pending" | "confirmed" | "completed" | "cancelled") {
    const appt = items.find((i) => i.id === id);
    let meeting_link: string | undefined;
    if (status === "confirmed" && appt?.type === "online" && !appt?.meeting_link) {
      meeting_link = generateJitsiMeetLink();
    }

    const { error } = await supabase
      .from("appointments")
      .update(meeting_link ? { status, meeting_link } : { status })
      .eq("id", id);
    if (error) { toast.error(error.message); return; }

    if (status === "confirmed" && appt?.client_id) {
      await notifyClient(appt, meeting_link ?? appt.meeting_link ?? null, "confirmed");
      toast.success(meeting_link ? "Onaylandı, link oluşturuldu, danışana mesaj gitti" : "Onaylandı, danışana mesaj gitti");
    } else if (status === "cancelled" && appt?.client_id) {
      await notifyClient(appt, null, "cancelled");
      toast.success("İptal edildi, danışana bildirildi");
    } else if (status === "completed" && appt?.client_id) {
      // Open session note dialog
      setNoteFor(appt);
      setNoteTitle(`Seans notu — ${new Date(appt.appointment_date).toLocaleDateString("tr-TR")}`);
      setNoteContent("");
      toast.success("Tamamlandı olarak işaretlendi");
    } else {
      toast.success("Güncellendi");
    }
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

  async function saveNote() {
    if (!noteFor || !noteContent.trim()) {
      toast.error("Not içeriği boş olamaz");
      return;
    }
    setSavingNote(true);
    const { error } = await supabase.from("session_notes").insert({
      client_id: noteFor.client_id,
      title: noteTitle || null,
      content: noteContent.trim(),
      session_date: noteFor.appointment_date,
      is_private: true,
    });
    setSavingNote(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Seans notu kaydedildi");
    setNoteFor(null);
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
                {a.status === "confirmed" && (
                  <>
                    {a.type === "online" && (
                      <Button size="sm" variant="outline" onClick={() => regenerateLink(a.id)} title="Yeni link üret">
                        <Video className="mr-1 h-3.5 w-3.5" /> Yeni link
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setStatus(a.id, "completed")} title="Tamamlandı + seans notu">
                      <Check className="mr-1 h-3.5 w-3.5" /> Tamamlandı
                    </Button>
                  </>
                )}
                {a.status === "completed" && a.client_id && (
                  <Button size="sm" variant="outline" onClick={() => {
                    setNoteFor(a);
                    setNoteTitle(`Seans notu — ${new Date(a.appointment_date).toLocaleDateString("tr-TR")}`);
                    setNoteContent("");
                  }}>
                    <FileText className="mr-1 h-3.5 w-3.5" /> Not ekle
                  </Button>
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && <li className="p-12 text-center text-sm text-muted-foreground">Randevu yok.</li>}
        </ul>
      </div>

      <Dialog open={!!noteFor} onOpenChange={(o) => !o && setNoteFor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Seans notu yaz</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {noteFor?.client_name} · {noteFor && new Date(noteFor.appointment_date).toLocaleDateString("tr-TR")}
            </p>
            <div>
              <label className="text-xs font-medium">Başlık (opsiyonel)</label>
              <Input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium">Not içeriği</label>
              <Textarea
                rows={6}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Seansta ele alınanlar, gözlemler, bir sonraki adımlar..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteFor(null)}>İptal</Button>
            <Button onClick={saveNote} disabled={savingNote}>{savingNote ? "Kaydediliyor..." : "Kaydet"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
