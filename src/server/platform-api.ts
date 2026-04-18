import type { PlatformTenant } from '@/types/tenant';
import { createClient } from '@supabase/supabase-js';

// Platform Supabase admin client (server-side only)
function getPlatformAdminClient() {
  return createClient(
    process.env.PLATFORM_SUPABASE_URL!,
    process.env.PLATFORM_SUPABASE_SERVICE_ROLE_KEY!
  );
}

// GET /api/tenants/by-domain
export async function handleTenantByDomain(domain: string): Promise<PlatformTenant | null> {
  const supabase = getPlatformAdminClient();

  const { data, error } = await supabase
    .from('platform_tenants')
    .select('*')
    .eq('domain', domain)
    .eq('status', 'active')
    .single();

  if (error || !data) {
    return null;
  }

  return data as PlatformTenant;
}

// POST /api/admin/tenants
export async function handleCreateTenant(body: {
  domain: string;
  businessName: string;
  plan?: string;
  adminEmail: string;
}): Promise<{ tenantId: string; supabaseUrl: string; supabaseKeys: any }> {
  const supabase = getPlatformAdminClient();

  // Platform tenant kaydı oluştur
  const { data: tenant, error } = await supabase
    .from('platform_tenants')
    .insert({
      domain: body.domain,
      business_name: body.businessName,
      plan: body.plan || 'starter',
      status: 'provisioning',
      supabase_url: 'PENDING', // Supabase creation sonrası güncellenecek
      supabase_anon_key: 'PENDING',
    })
    .select()
    .single();

  if (error) throw new Error(`Tenant creation failed: ${error.message}`);

  return {
    tenantId: tenant.id,
    supabaseUrl: tenant.supabase_url,
    supabaseKeys: {
      anon: tenant.supabase_anon_key,
    },
  };
}

// PUT /api/admin/tenants/:id
export async function handleUpdateTenant(
  id: string,
  updates: Partial<PlatformTenant>
): Promise<PlatformTenant> {
  const supabase = getPlatformAdminClient();

  const { data, error } = await supabase
    .from('platform_tenants')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(`Tenant update failed: ${error.message}`);

  return data as PlatformTenant;
}

// GET /api/admin/tenants (list all)
export async function handleListTenants(): Promise<PlatformTenant[]> {
  const supabase = getPlatformAdminClient();

  const { data, error } = await supabase
    .from('platform_tenants')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to list tenants: ${error.message}`);

  return data as PlatformTenant[];
}
