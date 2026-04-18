import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Inbox, Mail, Phone, Eye, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Submission = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  goal: string | null;
  activity_level: string | null;
  health_conditions: string[] | null;
  allergies: string[] | null;
  notes: string | null;
  status: string;
  is_read: boolean;
  created_at: string;
};

export const Route = createFileRoute("/admin/leadler/")({
  head: () => ({ meta: [{ title: "Lead'ler — Yönetim" }] }),
  component: LeadsPage,
});

function LeadsPage() {
  const [items, setItems] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Submission | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("assessment_submissions")
      .select("*")
      .order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function markRead(id: string) {
    const { error } = await supabase
      .from("assessment_submissions")
      .update({ is_read: true, status: "contacted" })
      .eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Okundu olarak işaretlendi");
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <Inbox className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold">Ön Değerlendirme Lead'leri</h1>
          <p className="text-muted-foreground">Web sitesinden gelen başvurular</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {loading ? (
          <p className="p-6 text-sm text-muted-foreground">Yükleniyor...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Henüz başvuru yok.</p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-medium flex items-center gap-2">
                    {s.full_name}
                    {!s.is_read && <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-brand-foreground">Yeni</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(s.created_at).toLocaleString("tr-TR")} · {s.goal || "—"}
                  </p>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p className="flex items-center gap-1"><Mail className="h-3 w-3" /> {s.email}</p>
                  {s.phone && <p className="flex items-center gap-1"><Phone className="h-3 w-3" /> {s.phone}</p>}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setOpen(s)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  {!s.is_read && (
                    <Button size="sm" onClick={() => markRead(s.id)}>
                      <Check className="mr-1 h-4 w-4" /> Okundu
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-lg">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.full_name}</DialogTitle>
              </DialogHeader>
              <dl className="space-y-2 text-sm">
                <Row k="E-posta" v={open.email} />
                <Row k="Telefon" v={open.phone} />
                <Row k="Yaş / Cinsiyet" v={[open.age, open.gender].filter(Boolean).join(" · ")} />
                <Row k="Boy / Kilo" v={[open.height_cm && `${open.height_cm} cm`, open.weight_kg && `${open.weight_kg} kg`].filter(Boolean).join(" · ")} />
                <Row k="Hedef" v={open.goal} />
                <Row k="Aktivite" v={open.activity_level} />
                <Row k="Sağlık durumu" v={open.health_conditions?.join(", ")} />
                <Row k="Alerji" v={open.allergies?.join(", ")} />
                <Row k="Not" v={open.notes} />
                <Row k="Tarih" v={new Date(open.created_at).toLocaleString("tr-TR")} />
              </dl>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string | number | null | undefined }) {
  if (!v) return null;
  return (
    <div className="grid grid-cols-3 gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="col-span-2">{String(v)}</dd>
    </div>
  );
}
