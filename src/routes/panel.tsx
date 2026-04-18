import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Home, ClipboardList, LineChart, MessageCircle, UtensilsCrossed, ChefHat, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/panel")({
  head: () => ({ meta: [{ title: "Danışan Paneli" }, { name: "robots", content: "noindex" }] }),
  component: PanelLayout,
});

const tabs = [
  { to: "/panel", label: "Ana", icon: Home },
  { to: "/panel/plan", label: "Plan", icon: ClipboardList },
  { to: "/panel/gunluk", label: "Günlük", icon: UtensilsCrossed },
  { to: "/panel/tarifler", label: "Tarif", icon: ChefHat },
  { to: "/panel/olcumler", label: "Ölçüm", icon: LineChart },
  { to: "/panel/asistan", label: "AI", icon: Sparkles },
  { to: "/panel/sohbet", label: "Sohbet", icon: MessageCircle },
] as const;

function PanelLayout() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (!loading && !user) nav({ to: "/giris" });
  }, [user, loading, nav]);

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-muted/30 pb-20">
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <ul className="mx-auto grid max-w-md grid-cols-7">
          {tabs.map((t) => {
            const active =
              t.to === "/panel"
                ? loc.pathname === "/panel"
                : loc.pathname.startsWith(t.to);
            const Icon = t.icon;
            return (
              <li key={t.to}>
                <Link
                  to={t.to}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                    active ? "text-brand" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : ""}`} />
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
