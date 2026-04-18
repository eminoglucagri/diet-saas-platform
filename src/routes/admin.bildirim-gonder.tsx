import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Send, Users, User as UserIcon, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { sendPush } from "@/lib/push";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/bildirim-gonder")({
  head: () => ({ meta: [{ title: "Bildirim Gönder" }, { name: "robots", content: "noindex" }] }),
  component: NotificationSenderPage,
});

type ClientRow = {
  id: string;
  full_name: string;
  email: string | null;
  user_id: string | null;
  is_active: boolean;
  has_push: boolean;
};

function NotificationSenderPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/panel");
  const [sending, setSending] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"all" | "select">("all");

  useEffect(() => {
    void loadClients();
  }, []);

  async function loadClients() {
    setLoading(true);
    const { data: clientList } = await supabase
      .from("clients")
      .select("id, full_name, email, user_id, is_active")
      .order("full_name");

    const userIds = (clientList ?? []).map((c) => c.user_id).filter((x): x is string => !!x);
    const { data: subs } = userIds.length
      ? await supabase.from("push_subscriptions").select("user_id").in("user_id", userIds)
      : { data: [] as { user_id: string }[] };

    const subsSet = new Set((subs ?? []).map((s) => s.user_id));
    setClients(
      (clientList ?? []).map((c) => ({
        ...c,
        has_push: !!c.user_id && subsSet.has(c.user_id),
      })),
    );
    setLoading(false);
  }

  function toggleClient(userId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  function selectAllVisible() {
    const visibleIds = filtered.map((c) => c.user_id).filter((x): x is string => !!x && clients.find((cc) => cc.user_id === x)?.has_push === true);
    setSelected(new Set(visibleIds));
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function handleSend() {
    if (!title.trim()) {
      toast.error("Başlık zorunlu");
      return;
    }

    let userIds: string[] = [];
    if (tab === "all") {
      userIds = clients
        .filter((c) => c.is_active && c.has_push && c.user_id)
        .map((c) => c.user_id!) as string[];
    } else {
      userIds = Array.from(selected);
    }

    if (userIds.length === 0) {
      toast.error("Gönderilecek alıcı yok");
      return;
    }

    if (!confirm(`${userIds.length} kişiye bildirim gönderilecek. Onaylıyor musunuz?`)) return;

    setSending(true);
    const res = await sendPush({
      user_ids: userIds,
      type: "motivational",
      title: title.trim(),
      body: body.trim() || undefined,
      url: url.trim() || "/panel",
      ignore_quiet_hours: false,
    });
    setSending(false);

    if (res.ok) {
      toast.success(`Gönderildi: ${res.sent ?? 0} başarılı, ${res.failed ?? 0} başarısız`);
      setTitle("");
      setBody("");
      setSelected(new Set());
    } else {
      toast.error(res.error ?? "Gönderim başarısız");
    }
  }

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.full_name.toLowerCase().includes(q) || (c.email ?? "").toLowerCase().includes(q);
  });

  const activeWithPush = clients.filter((c) => c.is_active && c.has_push).length;
  const totalActive = clients.filter((c) => c.is_active).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bildirim Gönder</h1>
        <p className="text-sm text-muted-foreground">
          Danışanlara push bildirim gönder. Toplam {totalActive} aktif danışan, {activeWithPush}{" "}
          tanesi push bildirimi açık.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mesaj İçeriği</CardTitle>
          <CardDescription>Tüm alıcılara aynı bildirim gönderilir.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Başlık *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Bugün su içmeyi unutma! 💧"
              maxLength={80}
            />
            <p className="text-xs text-muted-foreground">{title.length}/80</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="body">Mesaj</Label>
            <Textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Kısa motivasyon mesajı..."
              rows={3}
              maxLength={200}
            />
            <p className="text-xs text-muted-foreground">{body.length}/200</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="url">Tıklanınca açılacak URL</Label>
            <Input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="/panel"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alıcılar</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={(v) => setTab(v as "all" | "select")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="all">
                <Users className="mr-2 h-4 w-4" />
                Tüm aktif danışanlar ({activeWithPush})
              </TabsTrigger>
              <TabsTrigger value="select">
                <UserIcon className="mr-2 h-4 w-4" />
                Seç ({selected.size})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-4">
              <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                Push bildirimi açık olan <strong>{activeWithPush}</strong> aktif danışana
                gönderilecek. Sessiz saatleri olan danışanlar atlanacak.
              </div>
            </TabsContent>

            <TabsContent value="select" className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="İsim veya email ara..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="max-w-xs"
                />
                <Button type="button" variant="outline" size="sm" onClick={selectAllVisible}>
                  Görünenlerin push'u olanları seç
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={clearSelection}>
                  Temizle
                </Button>
              </div>
              <ScrollArea className="h-72 rounded-md border">
                {loading ? (
                  <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Yükleniyor...
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="p-6 text-center text-sm text-muted-foreground">Sonuç yok</div>
                ) : (
                  <div className="divide-y">
                    {filtered.map((c) => {
                      const disabled = !c.user_id || !c.has_push;
                      const checked = !!c.user_id && selected.has(c.user_id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center gap-3 px-3 py-2 ${
                            disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-muted/50"
                          }`}
                        >
                          <Checkbox
                            checked={checked}
                            disabled={disabled}
                            onCheckedChange={() => c.user_id && toggleClient(c.user_id)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{c.full_name}</div>
                            {c.email && (
                              <div className="truncate text-xs text-muted-foreground">{c.email}</div>
                            )}
                          </div>
                          {!c.is_active && <Badge variant="outline">Pasif</Badge>}
                          {!c.user_id && <Badge variant="outline">Hesap yok</Badge>}
                          {c.user_id && !c.has_push && (
                            <Badge variant="outline">Push kapalı</Badge>
                          )}
                          {c.has_push && <Badge variant="secondary">Push açık</Badge>}
                        </label>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button onClick={handleSend} disabled={sending || !title.trim()} size="lg">
          {sending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gönderiliyor...
            </>
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              {tab === "all" ? `${activeWithPush} kişiye gönder` : `${selected.size} kişiye gönder`}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
