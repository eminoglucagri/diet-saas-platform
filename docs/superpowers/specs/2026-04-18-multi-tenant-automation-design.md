# Diyet SaaS Multi-Tenant Otomasyon Sistemi

## Overview

Multi-tenant dietetics SaaS platform. Each dietitian customer gets their own Supabase project, isolated database, and customizable corporate website.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Cloudflare Edge                             │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Domain → Tenant Resolution                              │   │
│  │  - Custom domains: diyetisyen1.com                      │   │
│  │  - Platform API: api.multy-diet.app                     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
┌──────────────────────────────▼──────────────────────────────────┐
│                     Platform API                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Tenant Registry (master Supabase)                       │   │
│  │  - tenant_id, domain, supabase_url, supabase_keys       │   │
│  │  - branding_config, subscription_status                  │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Tenant 1       │  │  Tenant 2       │  │  Tenant N       │
│  diyet1.com     │  │  diyet2.com     │  │  diyetN.com     │
│                 │  │                 │  │                 │
│  Own Supabase   │  │  Own Supabase   │  │  Own Supabase   │
│  - Database     │  │  - Database     │  │  - Database     │
│  - Auth         │  │  - Auth         │  │  - Auth         │
│  - Storage      │  │  - Storage      │  │  - Storage      │
│  (isolated)     │  │  (isolated)     │  │  (isolated)     │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

## Tenant Provisioning Flow

### Manual Admin Entry (v1)

1. Admin receives customer order
2. Admin navigates to `/admin/tenant-management/new`
3. Admin enters:
   - Domain name (e.g., `diyetisyen1.com`)
   - Business name, logo, theme colors
   - Corporate content
4. System creates:
   - **New Supabase project** for tenant
   - Tenant record in platform database
   - Initial admin account in tenant's Supabase
   - DNS configuration instructions
5. Admin configures DNS at customer's registrar:
   - CNAME to Cloudflare
6. System provisions SSL via Cloudflare

### Tenant Creation API

```typescript
POST /api/admin/tenants
{
  "domain": "diyetisyen1.com",
  "businessName": "Dr. Ayşe Diyet",
  "plan": "professional",
  "adminEmail": "admin@diyetisyen1.com"
}

// Response
{
  "tenantId": "uuid",
  "supabaseUrl": "https://xxxx.supabase.co",
  "supabaseKeys": {
    "anon": "...",
    "serviceRole": "..."
  },
  "dnsInstructions": {
    "type": "CNAME",
    "name": "diyetisyen1.com",
    "value": "cname.multy-diet.app"
  }
}
```

## Database Schema

### Platform Database (master)

```sql
-- Platform tenant registry
CREATE TABLE platform_tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain VARCHAR(255) UNIQUE NOT NULL,
  business_name VARCHAR(255) NOT NULL,
  plan VARCHAR(50) DEFAULT 'starter',
  status VARCHAR(20) DEFAULT 'provisioning', -- provisioning, active, suspended

  -- Per-tenant Supabase credentials
  supabase_url TEXT NOT NULL,
  supabase_anon_key TEXT NOT NULL,
  supabase_service_role_key TEXT,

  -- Branding
  logo_url TEXT,
  primary_color VARCHAR(7) DEFAULT '#10b981',
  secondary_color VARCHAR(7) DEFAULT '#059669',

  -- Content (JSON for flexibility)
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

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Platform admins
CREATE TABLE platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Tenant Database Schema (per Supabase project)

Each tenant's Supabase has the full application schema:

```sql
-- Standard tables (tenant-specific, no tenant_id needed)
CREATE TABLE clients (...);
CREATE TABLE diet_plans (...);
CREATE TABLE profiles (...);
CREATE TABLE appointments (...);
CREATE TABLE blog_posts (...);
CREATE TABLE recipes (...);
-- etc.

-- Storage buckets (tenant-scoped)
-- bucket: 'logos' (public)
-- bucket: 'certificates' (private)
-- bucket: 'recipe-images' (public)
-- bucket: 'blog-images' (public)
```

## Lovable Dependency Removal

### 1. Replace @lovable.dev/vite-tanstack-config

**Before:**
```typescript
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
```

**After (vite.config.ts):**
```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import cloudflare from "vite-plugin-cloudflare";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsConfigPaths(),
    cloudflare(),
  ],
});
```

### 2. Replace AI Edge Functions

**Before:** Supabase Edge Functions (Lovable AI binding)

**After:** API routes with OpenAI SDK
```typescript
// src/lib/openai.ts
import OpenAI from 'openai';

export function createOpenAIClient(apiKey?: string) {
  return new OpenAI({
    apiKey: apiKey || process.env.OPENAI_API_KEY,
  });
}
```

### 3. Remove Lovable Files

```bash
rm -rf .lovable/
rm -rf supabase/functions/_shared/lovable-*
```

### 4. Environment Variables

```bash
# Platform
PLATFORM_SUPABASE_URL=
PLATFORM_SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=

# Tenant (runtime)
TENANT_SUPABASE_URL=   # Set dynamically per request
TENANT_SUPABASE_ANON_KEY=
```

## Component Changes

### 1. Dynamic Supabase Client

```typescript
// src/lib/supabase.ts
let supabaseUrl: string;
let supabaseKey: string;

export function setTenantConfig(url: string, anonKey: string) {
  supabaseUrl = url;
  supabaseKey = anonKey;
}

export function getSupabaseClient() {
  return createClient(supabaseUrl, supabaseKey);
}
```

### 2. Tenant Resolution

```typescript
// src/lib/tenant.ts
export async function getTenantFromDomain(domain: string) {
  // Platform API call to resolve tenant
  const { data } = await fetch(
    `https://api.multy-diet.app/tenants/by-domain?domain=${domain}`
  ).then(r => r.json());

  return data; // { id, supabaseUrl, supabaseAnonKey, branding }
}
```

### 3. Theme Provider

```typescript
// src/components/ThemeProvider.tsx
export function ThemeProvider({ children, tenant }: { children: React.ReactNode, tenant: Tenant }) {
  useEffect(() => {
    document.documentElement.style.setProperty('--color-primary', tenant.primary_color);
    document.documentElement.style.setProperty('--color-secondary', tenant.secondary_color);
  }, [tenant]);

  return <>{children}</>;
}
```

## Deployment

### Cloudflare Workers

```bash
# Wrangler.toml
main = "src/entry-server.tsx"
compatibility_date = "2025-09-24"

# Environment
[env.production]
vars = { PLATFORM_ENV = "production" }

# Secrets (via wrangler secret put)
# PLATFORM_SUPABASE_URL, PLATFORM_SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY
```

### GitHub Actions

```yaml
name: Deploy
on: [push]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: pnpm install
      - run: pnpm build
      - name: Deploy
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
```

## Tenant Management Admin Page

Route: `/admin/tenants`

Features:
- List all tenants with status badges
- Create new tenant (triggers Supabase provisioning)
- Edit tenant branding/content
- View tenant stats
- Suspend/activate tenant
- Access tenant's Supabase dashboard

## Security

1. **Database Isolation**: Each tenant's data in separate Supabase project
2. **Platform Access**: Platform API protected with platform admin auth
3. **Tenant Access**: Each tenant only accesses their own Supabase
4. **Storage**: Bucket policies restrict to tenant's objects
5. **API Keys**: Tenant-specific Supabase keys, never exposed to other tenants

## Implementation Phases

### Phase 1: Foundation
- [ ] Create platform Supabase project
- [ ] Platform tenant registry schema
- [ ] Remove Lovable dependencies from codebase
- [ ] Configure Cloudflare Workers deployment

### Phase 2: Multi-Tenant Core
- [ ] Tenant resolution middleware
- [ ] Dynamic Supabase client
- [ ] Theme provider
- [ ] Platform API routes

### Phase 3: Tenant Provisioning
- [ ] Tenant creation API (Supabase project creation)
- [ ] Admin tenant management page
- [ ] DNS configuration workflow

### Phase 4: Content System
- [ ] Dynamic content rendering
- [ ] Logo/theme application
- [ ] Corporate pages customization

### Phase 5: AI Integration
- [ ] Replace Lovable AI with OpenAI API
- [ ] Per-tenant AI enablement

## Open Questions (RESOLVED)

- [x] Each tenant has their own Supabase project ✓
- [x] Each tenant has their own storage bucket ✓
- [ ] Email notifications: per-tenant SMTP or centralized? (TBD)
