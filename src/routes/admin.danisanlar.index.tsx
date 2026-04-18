import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Search, User as UserIcon, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/danisanlar/")({
  component: ClientsList,
});

interface Client {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  goal: string | null;
  is_active: boolean;
  created_at: string;
}

function ClientsList() {
  const [items, setItems] = useState<Client[]>([]);
  const [activePlans, setActivePlans] = useState<Record<string, { title: string; method: string | null }>>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("clients").select("*").order("created_at", { ascending: false });
      const list = (data ?? []) as Client[];
      setItems(list);
      if (list.length > 0) {
        const { data: plans } = await supabase
          .from("diet_plans")
          .select("client_id,title,method:diet_methods(name)")
          .in("client_id", list.map((c) => c.id))
          .eq("is_active", true);
        const map: Record<string, { title: string; method: string | null }> = {};
        (plans ?? []).forEach((p: any) => {
          const m = Array.isArray(p.method) ? p.method[0] : p.method;
          map[p.client_id] = { title: p.title, method: m?.name ?? null };
        });
        setActivePlans(map);
      }
    })();
  }, []);

  const filtered = items.filter((c) => c.full_name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Danışanlar</h1>
          <p className="text-sm text-muted-foreground">{items.length} danışan</p>
        </div>
        <Button asChild className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link to="/admin/danisanlar/yeni"><Plus className="mr-1 h-4 w-4" /> Yeni Danışan</Link>
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara..." className="pl-9" />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">İsim</th>
              <th className="px-4 py-3">İletişim</th>
              <th className="px-4 py-3">Hedef</th>
              <th className="px-4 py-3">Aktif Plan</th>
              <th className="px-4 py-3">Durum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((c) => {
              const ap = activePlans[c.id];
              return (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link to={"/admin/danisanlar/$id" as string} params={{ id: c.id }} className="flex items-center gap-2 font-medium hover:text-brand">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted"><UserIcon className="h-4 w-4" /></span>
                      {c.full_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <div>{c.email}</div>
                    <div className="text-xs">{c.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.goal ?? "—"}</td>
                  <td className="px-4 py-3">
                    {ap ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        <Sparkles className="h-3 w-3" /> {ap.method ?? ap.title}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Plan yok</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs ${c.is_active ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground"}`}>
                      {c.is_active ? "Aktif" : "Pasif"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">Danışan yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
