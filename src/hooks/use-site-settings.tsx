import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { applyTheme } from "@/lib/themes";

export interface SiteSettings {
  id: string;
  site_name: string;
  tagline: string | null;
  logo_url: string | null;
  hero_image_url: string | null;
  about_text: string | null;
  about_image_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  instagram: string | null;
  facebook: string | null;
  youtube: string | null;
  linkedin: string | null;
  kvkk_text: string | null;
  cookie_text: string | null;
  active_theme: string;
  meta_title: string | null;
  meta_description: string | null;
}

interface Ctx {
  settings: SiteSettings | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const SettingsCtx = createContext<Ctx | undefined>(undefined);

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data } = await supabase.from("site_settings").select("*").limit(1).maybeSingle();
    if (data) {
      setSettings(data as SiteSettings);
      applyTheme(data.active_theme);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <SettingsCtx.Provider value={{ settings, loading, refresh: load }}>
      {children}
    </SettingsCtx.Provider>
  );
}

export function useSiteSettings() {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("useSiteSettings must be used within SiteSettingsProvider");
  return c;
}
