import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Search, User as UserIcon } from "lucide-react";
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
  const [q, setQ] = useState("");

  useEffect(() => {
    supabase.from("clients").select("*").order("created_at", { ascending: false }).then(({ data }) => setItems(data ?? []));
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
              <th className="px-4 py-3">Durum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((c) => (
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
                  <span className={`rounded-full px-2 py-1 text-xs ${c.is_active ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground"}`}>
                    {c.is_active ? "Aktif" : "Pasif"}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">Danışan yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
