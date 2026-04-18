import { createFileRoute, Outlet, useNavigate, useLocation, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Sparkles,
  FileText,
  Settings as SettingsIcon,
  ChefHat,
  Leaf,
  LogOut,
  ShieldCheck,
  Inbox,
  Award,
  Heart,
  MessageCircle,
  Star,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Yönetim Paneli" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };
const nav: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/leadler", label: "Lead'ler", icon: Inbox },
  { to: "/admin/danisanlar", label: "Danışanlar", icon: Users },
  { to: "/admin/randevular", label: "Randevular", icon: CalendarDays },
  { to: "/admin/sohbet", label: "Sohbet", icon: MessageCircle },
  { to: "/admin/diyet-planlari", label: "AI Diyet Planı", icon: Sparkles },
  { to: "/admin/tarifler", label: "Tarifler", icon: ChefHat },
  { to: "/admin/blog", label: "Blog", icon: FileText },
  { to: "/admin/basari-hikayeleri", label: "Başarı Hikayeleri", icon: Heart },
  { to: "/admin/yorumlar", label: "Müşteri Yorumları", icon: Star },
  { to: "/admin/sertifikalar", label: "Sertifikalar", icon: Award },
  { to: "/admin/ayarlar", label: "Site Ayarları", icon: SettingsIcon },
];

function AdminLayout() {
  const { user, isStaff, isSuperAdmin, loading, rolesLoaded, signOut } = useAuth();
  const { settings } = useSiteSettings();
  const nav_ = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (loading || !rolesLoaded) return;
    if (!user) nav_({ to: "/giris" });
    else if (!isStaff) nav_({ to: "/panel" });
  }, [user, isStaff, loading, rolesLoaded, nav_]);

  if (loading || !rolesLoaded || !user || !isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-64 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Leaf className="h-4 w-4" />
          </span>
          <span className="font-semibold">{settings?.site_name ?? "NutriPro"}</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {nav.map((item) => {
            const active = item.exact ? loc.pathname === item.to : loc.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to as string}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent",
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          {isSuperAdmin && (
            <Link
              to="/superadmin"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                loc.pathname.startsWith("/superadmin")
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent",
              )}
            >
              <ShieldCheck className="h-4 w-4" />
              Süper Admin
            </Link>
          )}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2 px-2 text-xs text-muted-foreground">{user.email}</div>
          <Button variant="outline" size="sm" className="w-full" onClick={() => { signOut(); nav_({ to: "/" }); }}>
            <LogOut className="mr-2 h-4 w-4" /> Çıkış
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-x-auto">
        <div className="border-b border-border bg-background px-8 py-4">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">← Siteyi görüntüle</Link>
        </div>
        <div className="p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
