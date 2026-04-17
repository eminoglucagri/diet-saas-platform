import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, Users, FileText, Database } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/superadmin/")({
  head: () => ({ meta: [{ title: "Süper Admin" }, { name: "robots", content: "noindex" }] }),
  component: SuperAdminPage,
});

function SuperAdminPage() {
  const { isSuperAdmin, loading, user } = useAuth();
  const nav = useNavigate();
  const [stats, setStats] = useState({ users: 0, clients: 0, posts: 0, plans: 0, kvkkRecords: 0 });

  useEffect(() => {
    if (!loading && (!user || !isSuperAdmin)) nav({ to: "/" });
  }, [user, isSuperAdmin, loading, nav]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    (async () => {
      const [u, c, p, dp, k] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("blog_posts").select("id", { count: "exact", head: true }),
        supabase.from("diet_plans").select("id", { count: "exact", head: true }),
        supabase.from("kvkk_consents").select("id", { count: "exact", head: true }),
      ]);
      setStats({ users: u.count ?? 0, clients: c.count ?? 0, posts: p.count ?? 0, plans: dp.count ?? 0, kvkkRecords: k.count ?? 0 });
    })();
  }, [isSuperAdmin]);

  if (!isSuperAdmin) return null;

  const cards = [
    { l: "Toplam kullanıcı", v: stats.users, icon: Users },
    { l: "Toplam danışan", v: stats.clients, icon: Users },
    { l: "Blog yazısı", v: stats.posts, icon: FileText },
    { l: "Diyet planı", v: stats.plans, icon: Database },
    { l: "KVKK rıza kayıtları", v: stats.kvkkRecords, icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-muted/30 p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Süper Admin Paneli</h1>
            <p className="text-sm text-muted-foreground">Sistem geneli yönetim ve denetim</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {cards.map((c) => (
            <div key={c.l} className="rounded-xl border border-border bg-card p-5">
              <c.icon className="h-5 w-5 text-brand" />
              <p className="mt-3 text-3xl font-bold">{c.v}</p>
              <p className="text-sm text-muted-foreground">{c.l}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold">Lisans & Sürüm</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <dt className="text-muted-foreground">Sürüm</dt><dd>NutriPro v1.0</dd>
            <dt className="text-muted-foreground">Lisans tipi</dt><dd>Tek müşteri kurulumu</dd>
            <dt className="text-muted-foreground">Kurulum tarihi</dt><dd>{new Date().toLocaleDateString("tr-TR")}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}
