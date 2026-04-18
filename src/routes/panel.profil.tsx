import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { User as UserIcon, LogOut, Mail, Phone, Target as TargetIcon, Activity } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { NotificationSettings } from "@/components/pwa/NotificationSettings";
import { PushDiagnostics } from "@/components/pwa/PushDiagnostics";

export const Route = createFileRoute("/panel/profil")({
  component: Profile,
});

type Client = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  gender: string | null;
  height_cm: number | null;
  goal: string | null;
  activity_level: string | null;
  allergies: string[] | null;
  dietary_preferences: string[] | null;
};

function Profile() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [client, setClient] = useState<Client | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("clients").select("*").eq("user_id", user.id).maybeSingle();
      setClient(data);
    })();
  }, [user]);

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10">
          <UserIcon className="h-7 w-7 text-brand" />
        </div>
        <div>
          <h1 className="text-lg font-bold">{client?.full_name ?? "Profilim"}</h1>
          <p className="text-xs text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      {client ? (
        <div className="space-y-3">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-2 text-sm font-semibold">İletişim</h2>
            <div className="space-y-1.5 text-sm">
              {client.email && <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /> {client.email}</p>}
              {client.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /> {client.phone}</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-2 text-sm font-semibold">Sağlık Bilgileri</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              {client.height_cm && (<><dt className="text-muted-foreground">Boy</dt><dd>{client.height_cm} cm</dd></>)}
              {client.birth_date && (<><dt className="text-muted-foreground">Doğum</dt><dd>{new Date(client.birth_date).toLocaleDateString("tr-TR")}</dd></>)}
              {client.gender && (<><dt className="text-muted-foreground">Cinsiyet</dt><dd>{client.gender === "male" ? "Erkek" : client.gender === "female" ? "Kadın" : "—"}</dd></>)}
              {client.activity_level && (<><dt className="text-muted-foreground">Aktivite</dt><dd>{client.activity_level}</dd></>)}
            </dl>
          </section>

          {client.goal && (
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><TargetIcon className="h-4 w-4 text-brand" /> Hedef</h2>
              <p className="text-sm">{client.goal}</p>
            </section>
          )}

          {(client.allergies?.length || client.dietary_preferences?.length) ? (
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Activity className="h-4 w-4 text-brand" /> Tercihler</h2>
              {client.dietary_preferences && client.dietary_preferences.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs text-muted-foreground">Beslenme</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {client.dietary_preferences.map((p) => (
                      <span key={p} className="rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">{p}</span>
                    ))}
                  </div>
                </div>
              )}
              {client.allergies && client.allergies.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground">Alerjiler</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {client.allergies.map((a) => (
                      <span key={a} className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">{a}</span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          Diyetisyeniniz sizi henüz sisteme eklemedi.
        </div>
      )}

      {user && (
        <div className="mt-4 space-y-3">
          <NotificationSettings userId={user.id} />
          <PushDiagnostics />
        </div>
      )}

      <div className="mt-6 space-y-2">
        <Link to="/panel/hedefler" className="block rounded-2xl border border-border bg-card p-4 text-sm font-medium hover:border-brand">🎯 Hedefler & Rozetler</Link>
        <Link to="/panel/yorumlar" className="block rounded-2xl border border-border bg-card p-4 text-sm font-medium hover:border-brand">⭐ Deneyimimi paylaş</Link>
        <Button variant="outline" className="w-full" onClick={() => { signOut(); nav({ to: "/" }); }}>
          <LogOut className="mr-2 h-4 w-4" /> Çıkış yap
        </Button>
      </div>
    </main>
  );
}
