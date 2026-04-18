import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Target, Plus, Award, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/hedefler")({
  component: Goals,
});

type Goal = {
  id: string;
  goal_type: string;
  title: string;
  description: string | null;
  start_value: number | null;
  target_value: number | null;
  unit: string | null;
  target_date: string | null;
  status: string;
};

type Badge = { id: string; name: string; description: string | null; icon: string | null };
type UserBadge = { id: string; awarded_at: string; badge_id: string };

function Goals() {
  const { user } = useAuth();
  const [clientId, setClientId] = useState<string | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ goal_type: "weight", title: "", target_value: "", unit: "kg", target_date: "" });
  const [saving, setSaving] = useState(false);

  const load = async (cid: string) => {
    const [g, b, ub] = await Promise.all([
      supabase.from("goals").select("*").eq("client_id", cid).order("created_at", { ascending: false }),
      supabase.from("badges").select("id,name,description,icon").eq("is_active", true).order("display_order"),
      supabase.from("user_badges").select("id,awarded_at,badge_id").eq("client_id", cid),
    ]);
    setGoals(g.data ?? []);
    setBadges(b.data ?? []);
    setEarned(new Set((ub.data ?? []).map((x) => x.badge_id)));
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
    if (!clientId || !form.title.trim()) return toast.error("Başlık gerekli");
    setSaving(true);
    const { error } = await supabase.from("goals").insert({
      client_id: clientId,
      goal_type: form.goal_type as any,
      title: form.title,
      target_value: form.target_value ? Number(form.target_value) : null,
      unit: form.unit || null,
      target_date: form.target_date || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Hedef eklendi");
    setOpen(false);
    setForm({ goal_type: "weight", title: "", target_value: "", unit: "kg", target_date: "" });
    if (clientId) await load(clientId);
  };

  const markAchieved = async (id: string) => {
    const { error } = await supabase
      .from("goals")
      .update({ status: "achieved", achieved_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Tebrikler! 🎉");
    if (clientId) await load(clientId);
  };

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-xl font-bold">Hedeflerim</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Yeni</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Yeni hedef</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Tür</Label>
                <Select value={form.goal_type} onValueChange={(v) => setForm({ ...form, goal_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weight">Kilo</SelectItem>
                    <SelectItem value="waist">Bel</SelectItem>
                    <SelectItem value="body_fat">Yağ oranı</SelectItem>
                    <SelectItem value="water">Su</SelectItem>
                    <SelectItem value="steps">Adım</SelectItem>
                    <SelectItem value="habit">Alışkanlık</SelectItem>
                    <SelectItem value="custom">Diğer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Başlık</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Örn: 5 kg vermek" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Hedef değer</Label><Input type="number" step="0.1" value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} /></div>
                <div><Label>Birim</Label><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
              </div>
              <div><Label>Hedef tarih</Label><Input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} /></div>
              <Button className="w-full" onClick={submit} disabled={saving}>{saving ? "Kaydediliyor..." : "Kaydet"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <section className="space-y-2">
        {goals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <Target className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">Henüz hedef belirlemediniz.</p>
          </div>
        ) : (
          goals.map((g) => (
            <div key={g.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">{g.title}</p>
                  {g.target_value != null && (
                    <p className="text-xs text-muted-foreground">Hedef: {g.target_value} {g.unit ?? ""} {g.target_date && `· ${new Date(g.target_date).toLocaleDateString("tr-TR")}`}</p>
                  )}
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    g.status === "achieved" ? "bg-green-500/10 text-green-700 dark:text-green-400" : "bg-brand/10 text-brand"
                  }`}>{g.status === "achieved" ? "Başarıldı" : g.status === "abandoned" ? "Bırakıldı" : "Aktif"}</span>
                </div>
                {g.status === "active" && (
                  <Button size="sm" variant="outline" onClick={() => markAchieved(g.id)}><Check className="h-3.5 w-3.5" /></Button>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Award className="h-4 w-4 text-brand" /> Rozetler</h2>
        <div className="grid grid-cols-3 gap-3">
          {badges.map((b) => {
            const got = earned.has(b.id);
            return (
              <div key={b.id} className={`flex flex-col items-center rounded-2xl border p-3 text-center ${got ? "border-brand bg-brand/5" : "border-border bg-card opacity-50"}`}>
                <div className="text-3xl">{b.icon ?? "🏅"}</div>
                <p className="mt-1.5 text-xs font-medium leading-tight">{b.name}</p>
                {b.description && <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-2">{b.description}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
