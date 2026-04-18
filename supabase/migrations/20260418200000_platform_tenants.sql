-- Platform tenant registry
CREATE TABLE IF NOT EXISTS platform_tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain VARCHAR(255) UNIQUE NOT NULL,
  business_name VARCHAR(255) NOT NULL,
  plan VARCHAR(50) DEFAULT 'starter',
  status VARCHAR(20) DEFAULT 'provisioning',

  -- Per-tenant Supabase credentials
  supabase_url TEXT NOT NULL,
  supabase_anon_key TEXT NOT NULL,
  supabase_service_role_key TEXT,

  -- Branding
  logo_url TEXT,
  primary_color VARCHAR(7) DEFAULT '#10b981',
  secondary_color VARCHAR(7) DEFAULT '#059669',

  -- Content
  about_text TEXT,
  services JSONB DEFAULT '[]',
  contact_phone VARCHAR(50),
  contact_email VARCHAR(255),
  contact_address TEXT,
  social_links JSONB DEFAULT '{}',
  certificates JSONB DEFAULT '[]',
  success_stories JSONB DEFAULT '[]',

  -- AI
  ai_enabled BOOLEAN DEFAULT false,
  openai_api_key TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Platform admins
CREATE TABLE IF NOT EXISTS platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for domain lookups
CREATE INDEX IF NOT EXISTS idx_platform_tenants_domain ON platform_tenants(domain);
CREATE INDEX IF NOT EXISTS idx_platform_tenants_status ON platform_tenants(status);
