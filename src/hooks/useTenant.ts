import { useState, useEffect } from 'react';
import type { PlatformTenant } from '@/types/tenant';
import { resolveTenantFromDomain } from '@/lib/tenant-resolution';
import { setTenantSupabaseConfig } from '@/lib/supabase-tenant';

interface UseTenantResult {
  tenant: PlatformTenant | null;
  isLoading: boolean;
  error: Error | null;
}

export function useTenant(): UseTenantResult {
  const [tenant, setTenant] = useState<PlatformTenant | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const domain = window.location.hostname;

    resolveTenantFromDomain(domain)
      .then((resolvedTenant) => {
        if (resolvedTenant) {
          setTenant(resolvedTenant);
          // Configure Supabase for this tenant
          setTenantSupabaseConfig(resolvedTenant.supabase_url, resolvedTenant.supabase_anon_key);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        setError(err);
        setIsLoading(false);
      });
  }, []);

  return { tenant, isLoading, error };
}
