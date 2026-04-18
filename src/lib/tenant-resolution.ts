import type { PlatformTenant } from '@/types/tenant';

const TENANT_CACHE = new Map<string, { tenant: PlatformTenant; expiry: number }>();
const CACHE_TTL = 60 * 1000; // 1 minute

export async function resolveTenantFromDomain(domain: string): Promise<PlatformTenant | null> {
  const normalizedDomain = domain.replace(/^www\./, '');

  // Check cache
  const cached = TENANT_CACHE.get(normalizedDomain);
  if (cached && cached.expiry > Date.now()) {
    return cached.tenant;
  }

  // Fetch from platform API
  try {
    const platformUrl = import.meta.env.VITE_PLATFORM_API_URL || 'https://api.multy-diet.app';
    const response = await fetch(`${platformUrl}/tenants/by-domain?domain=${encodeURIComponent(normalizedDomain)}`);

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Tenant resolution failed: ${response.status}`);
    }

    const tenant: PlatformTenant = await response.json();

    // Cache the result
    TENANT_CACHE.set(normalizedDomain, {
      tenant,
      expiry: Date.now() + CACHE_TTL,
    });

    return tenant;
  } catch (error) {
    console.error('Tenant resolution error:', error);
    return null;
  }
}

export function clearTenantCache(domain?: string): void {
  if (domain) {
    TENANT_CACHE.delete(domain.replace(/^www\./, ''));
  } else {
    TENANT_CACHE.clear();
  }
}
