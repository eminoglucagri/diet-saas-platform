import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LineChart as LineChartIcon, Plus } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/olcumler")({
  component: Measurements,
});

type Measurement = {
  id: string;
  measured_at: string;
  weight_kg: number | null;
  waist_cm: number | null;
  body_fat_pct: number | null;
  hip_cm: number | null;
};

function Measurements() {
  const { user } = useAuth();
  const [clientId, setClientId] = useState<string | null>(null);
  const [items, setItems] = useState<Measurement[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ weight_kg: "", waist_cm: "", body_fat_pct: "", hip_cm: "" });
  const [saving, setSaving] = useState(false);

  const load = async (cid: string) => {
    const { data } = await supabase
      .from("measurements")
      .select("id,measured_at,weight_kg,waist_cm,body_fat_pct,hip_cm")
      .eq("client_id", cid)
      .order("measured_at", { ascending: true });
    setItems(data ?? []);
  };

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase.from("clients").select("id").eq("user_id", user.id).maybeSingle();
      if (!c.data) return;
      setClientId(c.data.id);
      await load(c.data.id);
    })();
  }, [user]);

  const submit = async () => {
    if (!clientId) return;
    const payload: any = { client_id: clientId, measured_at: new Date().toISOString() };
    if (form.weight_kg) payload.weight_kg = Number(form.weight_kg);
    if (form.waist_cm) payload.waist_cm = Number(form.waist_cm);
    if (form.body_fat_pct) payload.body_fat_pct = Number(form.body_fat_pct);
    if (form.hip_cm) payload.hip_cm = Number(form.hip_cm);
    if (Object.keys(payload).length <= 2) return toast.error("En az bir değer girin.");
    setSaving(true);
    const { error } = await supabase.from("measurements").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Ölçüm kaydedildi");
    setOpen(false);
    setForm({ weight_kg: "", waist_cm: "", body_fat_pct: "", hip_cm: "" });
    await load(clientId);
  };

  const chartData = items.map((m) => ({
    date: new Date(m.measured_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }),
    Kilo: m.weight_kg,
    Bel: m.waist_cm,
    "Yağ %": m.body_fat_pct,
  }));

  const Chart = ({ dataKey, color, label }: { dataKey: string; color: string; label: string }) => {
    const has = items.some((m) => (m as any)[dataKeyMap[dataKey]] != null);
    if (!has) return null;
    return (
      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">{label}</h2>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" />
              <YAxis tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={{ r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    );
  };

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-xl font-bold">Ölçümlerim</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Ekle</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Yeni ölçüm</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Kilo (kg)</Label><Input type="number" step="0.1" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} /></div>
              <div><Label>Bel (cm)</Label><Input type="number" step="0.1" value={form.waist_cm} onChange={(e) => setForm({ ...form, waist_cm: e.target.value })} /></div>
              <div><Label>Yağ oranı (%)</Label><Input type="number" step="0.1" value={form.body_fat_pct} onChange={(e) => setForm({ ...form, body_fat_pct: e.target.value })} /></div>
              <div><Label>Kalça (cm)</Label><Input type="number" step="0.1" value={form.hip_cm} onChange={(e) => setForm({ ...form, hip_cm: e.target.value })} /></div>
              <Button className="w-full" onClick={submit} disabled={saving}>{saving ? "Kaydediliyor..." : "Kaydet"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <LineChartIcon className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Henüz ölçüm yok. İlk ölçümünüzü ekleyin.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <Chart dataKey="Kilo" color="hsl(var(--brand))" label="Kilo (kg)" />
          <Chart dataKey="Bel" color="hsl(var(--brand))" label="Bel (cm)" />
          <Chart dataKey="Yağ %" color="hsl(var(--brand))" label="Yağ oranı (%)" />
        </div>
      )}
    </main>
  );
}

const dataKeyMap: Record<string, string> = {
  Kilo: "weight_kg",
  Bel: "waist_cm",
  "Yağ %": "body_fat_pct",
};
