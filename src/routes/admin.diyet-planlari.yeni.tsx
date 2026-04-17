import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/diyet-planlari/yeni")({
  validateSearch: (s: Record<string, unknown>) => ({ clientId: (s.clientId as string) ?? "" }),
  component: NewPlan,
});

function NewPlan() {
  const { clientId: presetId } = Route.useSearch();
  const nav = useNavigate();
  const [clients, setClients] = useState<any[]>([]);
  const [clientId, setClientId] = useState(presetId);
  const [calories, setCalories] = useState("1800");
  const [extraNotes, setExtraNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from("clients").select("id,full_name,goal,allergies,height_cm,gender,birth_date,activity_level,dietary_preferences").order("full_name").then(({ data }) => setClients(data ?? []));
  }, []);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) { toast.error("Danışan seçin"); return; }
    const client = clients.find((c) => c.id === clientId);
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-diet-plan", {
        body: {
          client,
          daily_calories: Number(calories),
          notes: extraNotes,
        },
      });
      if (error) throw error;
      if (!data?.plan) throw new Error("Plan üretilemedi");
      const ins = await supabase.from("diet_plans").insert({
        client_id: clientId,
        title: data.plan.title ?? "Haftalık Beslenme Planı",
        description: data.plan.description ?? null,
        daily_calorie_target: Number(calories),
        protein_g: data.plan.protein_g ?? null,
        carbs_g: data.plan.carbs_g ?? null,
        fat_g: data.plan.fat_g ?? null,
        plan_data: data.plan,
        ai_generated: true,
      }).select().single();
      if (ins.error) throw ins.error;
      toast.success("Plan oluşturuldu");
      nav({ to: "/admin/diyet-planlari/$id" as string, params: { id: ins.data.id } });
    } catch (e: any) {
      toast.error(e.message ?? "Hata");
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/admin/diyet-planlari" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Planlara dön
      </Link>
      <div>
        <h1 className="text-2xl font-bold">AI Diyet Planı Üret</h1>
        <p className="text-sm text-muted-foreground">Türk mutfağına uygun, kişiselleştirilmiş haftalık plan</p>
      </div>
      <form onSubmit={generate} className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div>
          <Label>Danışan *</Label>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} required
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Seçin...</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.goal ? ` — ${c.goal}` : ""}</option>)}
          </select>
        </div>
        <div>
          <Label>Günlük kalori hedefi</Label>
          <Input type="number" value={calories} onChange={(e) => setCalories(e.target.value)} required />
        </div>
        <div>
          <Label>Ek notlar (alerjiler, tercihler)</Label>
          <Input value={extraNotes} onChange={(e) => setExtraNotes(e.target.value)} placeholder="Vejetaryen, glütensiz vb." />
        </div>
        <Button type="submit" disabled={busy} className="bg-brand text-brand-foreground hover:bg-brand/90">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          {busy ? "Üretiliyor..." : "Plan Üret"}
        </Button>
        <p className="text-xs text-muted-foreground">⚠ AI tarafından üretilen planlar, klinik değerlendirmenizden sonra danışanla paylaşılmalıdır. Tıbbi tavsiye yerine geçmez.</p>
      </form>
    </div>
  );
}
