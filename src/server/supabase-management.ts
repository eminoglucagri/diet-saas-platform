// Supabase Management API ile yeni tenant projesi oluşturur

export async function createSupabaseProject(tenantId: string, name: string) {
  const response = await fetch('https://api.supabase.com/v1/projects', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_MANAGEMENT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      organization_id: process.env.SUPABASE_ORG_ID,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create Supabase project: ${error}`);
  }

  const project = await response.json();

  return {
    id: project.id,
    name: project.name,
    url: `https://${project.id}.supabase.co`,
  };
}

// Project API key'lerini al
export async function getSupabaseProjectKeys(projectId: string) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${projectId}/api-keys`, {
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_MANAGEMENT_TOKEN}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch project keys');
  }

  const keys = await response.json();

  // Find anon and service_role keys
  const anonKey = keys.find((k: any) => k.name === 'anon key');
  const serviceKey = keys.find((k: any) => k.name === 'service_role key');

  return {
    anon: anonKey?.api_key || anonKey?.key,
    serviceRole: serviceKey?.api_key || serviceKey?.key,
  };
}

// Tenant veritabanını schema ile başlat
export async function initializeTenantDatabase(supabaseUrl: string, serviceKey: string) {
  // Mevcut schema'yı tenant projesine uygula
  // Bu migration dosyalarını çalıştırır
  const migrationFiles = [
    'supabase/migrations/20260418200000_platform_tenants.sql',
  ];

  for (const migration of migrationFiles) {
    try {
      const { readFileSync } = await import('fs');
      const migrationSql = readFileSync(migration, 'utf-8');

      // Supabase Management API ile migration çalıştır
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify({ query: migrationSql }),
      });

      if (!response.ok) {
        console.error(`Migration ${migration} failed:`, await response.text());
      }
    } catch (err) {
      console.error(`Migration ${migration} error:`, err);
    }
  }
}
