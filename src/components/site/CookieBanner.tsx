import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { X } from "lucide-react";

const STORAGE_KEY = "cookie-consent-v1";

type Consent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  ts: string;
};

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem("session-id");
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem("session-id", id);
  }
  return id;
}

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (!existing) setOpen(true);
  }, []);

  const save = async (c: Omit<Consent, "ts" | "necessary">) => {
    const consent: Consent = {
      necessary: true,
      analytics: c.analytics,
      marketing: c.marketing,
      ts: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
    setOpen(false);
    // Best-effort DB kayıt (RLS: anyone can insert).
    try {
      await supabase.from("cookie_consents").insert({
        necessary: true,
        analytics: c.analytics,
        marketing: c.marketing,
        session_id: getOrCreateSessionId(),
        user_agent: navigator.userAgent,
      });
    } catch {
      // sessizce yut — UX'i bloklamasın
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3">
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">Çerez tercihleri</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Sitemizin çalışması için zorunlu çerezleri kullanırız. Deneyimi geliştirmek
              ve içerikleri kişiselleştirmek için isteğe bağlı çerezleri kullanmak için
              onayınızı isteriz. Detaylar için{" "}
              <Link to="/cerez-politikasi" className="underline underline-offset-2">
                Çerez Politikası
              </Link>.
            </p>
          </div>
          <button onClick={() => save({ analytics: false, marketing: false })} aria-label="Kapat"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        {showDetails && (
          <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/40 p-4">
            <div className="flex items-start gap-3">
              <Checkbox checked disabled className="mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Zorunlu</p>
                <p className="text-xs text-muted-foreground">Sitenin çalışması için gereklidir, kapatılamaz.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox checked={analytics} onCheckedChange={(v) => setAnalytics(v === true)} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Analitik</p>
                <p className="text-xs text-muted-foreground">Ziyaret istatistikleri ile siteyi geliştirmemize yardımcı olur.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox checked={marketing} onCheckedChange={(v) => setMarketing(v === true)} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Pazarlama</p>
                <p className="text-xs text-muted-foreground">Kampanya ve içerik önerilerinin kişiselleştirilmesi için kullanılır.</p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowDetails((v) => !v)}>
            {showDetails ? "Detayları gizle" : "Tercihleri yönet"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => save({ analytics: false, marketing: false })}>
            Sadece zorunlu
          </Button>
          {showDetails ? (
            <Button size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90"
              onClick={() => save({ analytics, marketing })}>
              Seçimimi kaydet
            </Button>
          ) : (
            <Button size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90"
              onClick={() => save({ analytics: true, marketing: true })}>
              Tümünü kabul et
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
