import { useEffect, useState, createContext } from 'react';
import type { ReactNode } from 'react';
import type { PlatformTenant } from '@/types/tenant';
import { useTenant } from '@/hooks/useTenant';

interface TenantProviderProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export const TenantThemeContext = createContext<PlatformTenant | null>(null);

export function TenantProvider({ children, fallback }: TenantProviderProps) {
  const { tenant, isLoading, error } = useTenant();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // SSR veya henüz domain çözümlenmediyse loading göster
  if (!mounted || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !tenant) {
    return (
      fallback || (
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-destructive">Site Bulunamadı</h1>
            <p className="text-muted-foreground">Bu domain kayıtlı değil veya aktif değil.</p>
          </div>
        </div>
      )
    );
  }

  return (
    <TenantThemeContext.Provider value={tenant}>
      <TenantThemeEffect tenant={tenant} />
      {children}
    </TenantThemeContext.Provider>
  );
}

// Theme colors'ı DOM'a uygula
function TenantThemeEffect({ tenant }: { tenant: PlatformTenant }) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--color-primary', tenant.primary_color);
    root.style.setProperty('--color-secondary', tenant.secondary_color);

    // Favicon güncelle
    if (tenant.logo_url) {
      const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (favicon) {
        favicon.href = tenant.logo_url;
      }
    }
  }, [tenant]);

  return null;
}