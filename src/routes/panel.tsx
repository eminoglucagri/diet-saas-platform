import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, ClipboardList, LineChart, MessageCircle, UtensilsCrossed, ChefHat, Sparkles, Menu, Sun, User } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { OfflineBadge } from "@/components/pwa/OfflineBadge";
import { NotificationPermissionPrompt } from "@/components/pwa/NotificationPermissionPrompt";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useUnreadBadge } from "@/hooks/use-unread-badge";

export const Route = createFileRoute("/panel")({
  head: () => ({ meta: [{ title: "Danışan Paneli" }, { name: "robots", content: "noindex" }] }),
  component: PanelLayout,
});

const tabs = [
  { to: "/panel", label: "Ana Sayfa", icon: Home },
  { to: "/panel/bugun", label: "Bugün", icon: Sun },
  { to: "/panel/plan", label: "Diyet Planım", icon: ClipboardList },
  { to: "/panel/gunluk", label: "Günlük", icon: UtensilsCrossed },
  { to: "/panel/tarifler", label: "Tarifler", icon: ChefHat },
  { to: "/panel/olcumler", label: "Ölçümler", icon: LineChart },
  { to: "/panel/asistan", label: "AI Asistan", icon: Sparkles },
  { to: "/panel/sohbet", label: "Sohbet", icon: MessageCircle },
  { to: "/panel/profil", label: "Profil", icon: User },
] as const;

function PanelLayout() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  useThemeColor("#10b981");
  useUnreadBadge();

  useEffect(() => {
    if (!loading && !user) nav({ to: "/giris" });
  }, [user, loading, nav]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [loc.pathname]);

  if (loading || !user) return null;

  const isActive = (to: string) =>
    to === "/panel" ? loc.pathname === "/panel" : loc.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-muted/30 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Mobile top bar (md and below) */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-background/95 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Menüyü aç">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetHeader className="border-b border-border px-5 py-4">
              <SheetTitle className="text-left">Danışan Paneli</SheetTitle>
            </SheetHeader>
            <nav className="p-3">
              <ul className="space-y-1">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = isActive(t.to);
                  return (
                    <li key={t.to}>
                      <Link
                        to={t.to}
                        className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? "bg-brand/10 text-brand"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        {t.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold">Danışan Paneli</span>
        <div className="w-9" />
      </header>

      <div className="md:flex">
        {/* Desktop sidebar (md and above) */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-background md:block">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold">Danışan Paneli</h2>
          </div>
          <nav className="p-3">
            <ul className="space-y-1">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = isActive(t.to);
                return (
                  <li key={t.to}>
                    <Link
                      to={t.to}
                      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-brand/10 text-brand"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {t.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar (md and below) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-9">
          {tabs.map((t) => {
            const active = isActive(t.to);
            const Icon = t.icon;
            const short = t.label.split(" ")[0];
            return (
              <li key={t.to}>
                <Link
                  to={t.to}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                    active ? "text-brand" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : ""}`} />
                  {short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <OfflineBadge />
      <NotificationPermissionPrompt userId={user.id} />
    </div>
  );
}
