import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Trash2, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Tooltip } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/danisanlar/$id")({
  component: ClientDetail,
});

function ClientDetail() {
  const { id } = Route.useParams();
  const [client, setClient] = useState<any>(null);
  const [measurements, setMeasurements] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [newMeas, setNewMeas] = useState({ weight_kg: "", body_fat_pct: "", waist_cm: "", hip_cm: "" });
  const [newNote, setNewNote] = useState("");

  async function load() {
    const [c, m, n] = await Promise.all([
      supabase.from("clients").select("*").eq("id", id).single(),
      supabase.from("measurements").select("*").eq("client_id", id).order("measured_at"),
      supabase.from("session_notes").select("*").eq("client_id", id).order("session_date", { ascending: false }),
    ]);
    setClient(c.data); setMeasurements(m.data ?? []); setNotes(n.data ?? []);
  }
  useEffect(() => { load(); }, [id]);

  async function addMeasurement(e: React.FormEvent) {
    e.preventDefault();
    const payload: any = { client_id: id };
    if (newMeas.weight_kg) payload.weight_kg = Number(newMeas.weight_kg);
    if (newMeas.body_fat_pct) payload.body_fat_pct = Number(newMeas.body_fat_pct);
    if (newMeas.waist_cm) payload.waist_cm = Number(newMeas.waist_cm);
    if (newMeas.hip_cm) payload.hip_cm = Number(newMeas.hip_cm);
    if (client?.height_cm && payload.weight_kg) {
      const h = client.height_cm / 100;
      payload.bmi = +(payload.weight_kg / (h * h)).toFixed(2);
    }
    const { error } = await supabase.from("measurements").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Ölçüm eklendi");
    setNewMeas({ weight_kg: "", body_fat_pct: "", waist_cm: "", hip_cm: "" });
    load();
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNote.trim()) return;
    const { error } = await supabase.from("session_notes").insert({ client_id: id, content: newNote });
    if (error) { toast.error(error.message); return; }
    setNewNote(""); load();
  }

  async function deleteNote(nid: string) {
    await supabase.from("session_notes").delete().eq("id", nid);
    load();
  }

  if (!client) return <div className="text-sm text-muted-foreground">Yükleniyor...</div>;

  return (
    <div className="space-y-6">
      <Link to="/admin/danisanlar" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Danışanlara dön
      </Link>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{client.full_name}</h1>
          <p className="text-sm text-muted-foreground">{client.email} · {client.phone}</p>
        </div>
        <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to={"/admin/diyet-planlari/yeni" as string} search={{ clientId: id } as any}>AI Plan Üret</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Info label="Hedef" value={client.goal ?? "—"} />
        <Info label="Boy" value={client.height_cm ? `${client.height_cm} cm` : "—"} />
        <Info label="Doğum" value={client.birth_date ?? "—"} />
      </div>

      <MethodSuitabilityWidget clientId={id} />

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Ölçüm geçmişi</h2>
        {measurements.length > 0 ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="measured_at" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                <Line type="monotone" dataKey="weight_kg" name="Kilo" stroke="var(--brand)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Henüz ölçüm yok.</p>
        )}
        <form onSubmit={addMeasurement} className="mt-6 grid gap-3 md:grid-cols-5">
          <div><Label>Kilo</Label><Input type="number" step="0.1" value={newMeas.weight_kg} onChange={(e) => setNewMeas({ ...newMeas, weight_kg: e.target.value })} /></div>
          <div><Label>Yağ %</Label><Input type="number" step="0.1" value={newMeas.body_fat_pct} onChange={(e) => setNewMeas({ ...newMeas, body_fat_pct: e.target.value })} /></div>
          <div><Label>Bel</Label><Input type="number" step="0.1" value={newMeas.waist_cm} onChange={(e) => setNewMeas({ ...newMeas, waist_cm: e.target.value })} /></div>
          <div><Label>Kalça</Label><Input type="number" step="0.1" value={newMeas.hip_cm} onChange={(e) => setNewMeas({ ...newMeas, hip_cm: e.target.value })} /></div>
          <div className="flex items-end"><Button type="submit" className="w-full"><Plus className="mr-1 h-4 w-4" /> Ekle</Button></div>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">Seans notları</h2>
        <form onSubmit={addNote} className="mt-3 flex flex-col gap-2">
          <Textarea rows={3} value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Not..." />
          <Button type="submit" className="self-end">Not Ekle</Button>
        </form>
        <ul className="mt-4 space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">{n.session_date}</p>
                  <p className="mt-1 text-sm">{n.content}</p>
                </div>
                <button onClick={() => deleteNote(n.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}
