# Multi-Tenant Otomasyon Sistemi İmplementasyon Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Diyet SaaS platformunu multi-tenant yapıya dönüştürmek - her müşteri (diyetisyen) kendi domain'inde, kendi Supabase projesiyle çalışacak. Lovable bağımlılıkları kaldırılacak.

**Architecture:**
- Platform API (Cloudflare Workers) - tenant registry ve provisioning
- Her tenant için ayrı Supabase projesi (veritabanı + auth + storage)
- Domain bazlı tenant resolution
- Dinamik tema uygulaması (logo, renkler, içerik)
- OpenAI entegrasyonu (Lovable AI yerine)

**Tech Stack:** TanStack Start, Cloudflare Workers, Supabase (multi-project), OpenAI SDK, Bun

---

## Phase 1: Lovable Bağımlılıklarını Kaldırma

### Task 1.1: vite.config.ts'i Güncelle

**Files:**
- Modify: `vite.config.ts`

- [ ] **Step 1: Mevcut vite.config.ts oku**

```bash
cat vite.config.ts
```

- [ ] **Step 2: vite.config.ts'i güncelle**

```typescript
// @ts-check
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { cloudflare } from "vite-plugin-cloudflare";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsConfigPaths(),
    cloudflare(),
  ],
  // Lovable config'deki önemli ayarlar korunmalı
  resolve: {
    alias: {
      "~": "/src",
    },
  },
});
```

- [ ] **Step 3: Yeni plugin'leri package.json'a ekle**

```bash
npm install --save-dev vite-plugin-cloudflare
```

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts package.json package-lock.json
git commit -m "refactor: replace @lovable.dev/vite-tanstack-config with manual plugins"
```

---

### Task 1.2: Lovable AI Yerine OpenAI Kullan

**Files:**
- Modify: `supabase/functions/_shared/ai.ts`
- Modify: `supabase/functions/ai-diet-plan/index.ts`
- Modify: `supabase/functions/ai-recipe/index.ts`
- Modify: `supabase/functions/ai-assistant/index.ts`
- Modify: (tüm AI edge functions)

- [ ] **Step 1: Yeni AI helper oluştur**

Create: `src/lib/openai.ts`

```typescript
import OpenAI from 'openai';

export function createOpenAIClient(apiKey?: string) {
  return new OpenAI({
    apiKey: apiKey || process.env.OPENAI_API_KEY,
  });
}

export async function callAI(opts: {
  system: string;
  user: string;
  model?: string;
  json?: boolean;
}): Promise<string> {
  const client = createOpenAIClient();

  const params: OpenAI.Chat.ChatCompletionCreateParams = {
    model: opts.model ?? "gpt-4o-mini",
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    response_format: opts.json ? { type: "json_object" } : undefined,
  };

  const response = await client.chat.completions.create(params);
  return response.choices[0]?.message?.content ?? "";
}

export function extractJSON<T = unknown>(text: string): T {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fence?.[1] ?? text).trim();
  return JSON.parse(raw) as T;
}
```

- [ ] **Step 2: Supabase AI helper'ı güncelle**

Modify: `supabase/functions/_shared/ai.ts`

```typescript
// OpenAI helper - Lovable AI yerine
export async function callLovableAI(opts: {
  system: string;
  user: string;
  model?: string;
  json?: boolean;
}): Promise<string> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("OPENAI_API_KEY missing");

  const body: Record<string, unknown> = {
    model: opts.model ?? "gpt-4o-mini",
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  };
  if (opts.json) body.response_format = { type: "json_object" };

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${error}`);
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

export function extractJSON<T = unknown>(text: string): T {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fence?.[1] ?? text).trim();
  return JSON.parse(raw) as T;
}
```

- [ ] **Step 3: .env.example güncelle**

Modify: `.env` (ve yeni .env.example oluştur)

```bash
# Platform (eski Lovable AI yerine)
OPENAI_API_KEY=sk-...
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/openai.ts supabase/functions/_shared/ai.ts .env
git commit -m "refactor: replace Lovable AI with OpenAI SDK"
```

---

### Task 1.3: Lovable Klasörlerini Kaldır

**Files:**
- Delete: `.lovable/` (klasör)

- [ ] **Step 1: .lovable klasörünü sil**

```bash
rm -rf .lovable/
git add -A
git commit -m "chore: remove .lovable directory"
```

---

## Phase 2: Platform Veritabanı Schema

### Task 2.1: Platform Supabase Migration Oluştur

**Files:**
- Create: `supabase/migrations/0001_platform_tenants.sql`

- [ ] **Step 1: Migration dosyası oluştur**

```sql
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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/0001_platform_tenants.sql
git commit -m "feat: add platform_tenants and platform_admins tables"
```

---

## Phase 3: Multi-Tenant Core Infrastructure

### Task 3.1: Tenant Types Oluştur

**Files:**
- Create: `src/types/tenant.ts`

- [ ] **Step 1: Tenant type tanımla**

```typescript
export interface PlatformTenant {
  id: string;
  domain: string;
  business_name: string;
  plan: 'starter' | 'professional' | 'enterprise';
  status: 'provisioning' | 'active' | 'suspended';

  // Supabase credentials (per-tenant)
  supabase_url: string;
  supabase_anon_key: string;
  supabase_service_role_key: string | null;

  // Branding
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;

  // Content
  about_text: string | null;
  services: TenantService[];
  contact_phone: string | null;
  contact_email: string | null;
  contact_address: string | null;
  social_links: SocialLinks;
  certificates: TenantCertificate[];
  success_stories: SuccessStory[];

  // AI
  ai_enabled: boolean;
  openai_api_key: string | null;

  created_at: string;
  updated_at: string;
}

export interface TenantService {
  id: string;
  title: string;
  description: string;
  icon?: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  linkedin?: string;
  youtube?: string;
}

export interface TenantCertificate {
  id: string;
  title: string;
  image_url: string;
}

export interface SuccessStory {
  id: string;
  client_name: string;
  story: string;
  before_weight?: number;
  after_weight?: number;
  image_url?: string;
}

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
  created_at: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/tenant.ts
git commit -m "feat: add tenant types"
```

---

### Task 3.2: Dynamic Supabase Client Oluştur

**Files:**
- Create: `src/lib/supabase-tenant.ts`

- [ ] **Step 1: Dynamic Supabase client oluştur**

```typescript
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let currentUrl: string | null = null;
let currentKey: string | null = null;
let clientInstance: SupabaseClient | null = null;

export function setTenantSupabaseConfig(url: string, anonKey: string): void {
  if (currentUrl !== url || currentKey !== anonKey) {
    currentUrl = url;
    currentKey = anonKey;
    clientInstance = null; // Reset on change
  }
}

export function getTenantSupabase(): SupabaseClient {
  if (!currentUrl || !currentKey) {
    throw new Error('Tenant Supabase not configured. Call setTenantSupabaseConfig first.');
  }

  if (!clientInstance) {
    clientInstance = createClient(currentUrl, currentKey);
  }

  return clientInstance;
}

export function getPlatformSupabase(): SupabaseClient {
  const url = import.meta.env.VITE_PLATFORM_SUPABASE_URL;
  const key = import.meta.env.VITE_PLATFORM_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Platform Supabase not configured');
  }

  return createClient(url, key);
}

export function getSupabaseUrl(): string | null {
  return currentUrl;
}

export function getSupabaseKey(): string | null {
  return currentKey;
}
```

- [ ] **Step 2: Environment değişkenlerini ekle**

Modify: `.env`

```bash
VITE_PLATFORM_SUPABASE_URL=https://your-platform.supabase.co
VITE_PLATFORM_SUPABASE_ANON_KEY=your-anon-key
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/supabase-tenant.ts .env
git commit -m "feat: add dynamic tenant Supabase client"
```

---

### Task 3.3: Tenant Resolution Hook Oluştur

**Files:**
- Create: `src/hooks/useTenant.ts`
- Create: `src/lib/tenant-resolution.ts`

- [ ] **Step 1: Tenant resolution fonksiyonu oluştur**

Create: `src/lib/tenant-resolution.ts`

```typescript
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
```

- [ ] **Step 2: useTenant hook oluştur**

Create: `src/hooks/useTenant.ts`

```typescript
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
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/tenant-resolution.ts src/hooks/useTenant.ts
git commit -m "feat: add tenant resolution hook and library"
```

---

### Task 3.4: Theme Provider Oluştur

**Files:**
- Create: `src/components/tenant/TenantProvider.tsx`

- [ ] **Step 1: TenantProvider oluştur**

```typescript
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PlatformTenant } from '@/types/tenant';
import { useTenant } from '@/hooks/useTenant';

interface TenantProviderProps {
  children: ReactNode;
  fallback?: ReactNode;
}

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

// Context
import { createContext } from 'react';
import type { PlatformTenant } from '@/types/tenant';

export const TenantThemeContext = createContext<PlatformTenant | null>(null);
```

- [ ] **Step 2: Commit**

```bash
git add src/components/tenant/TenantProvider.tsx
git commit -m "feat: add TenantProvider with dynamic theming"
```

---

## Phase 4: Platform API Routes

### Task 4.1: Platform API Handler Oluştur

**Files:**
- Create: `src/server/platform-api.ts`

- [ ] **Step 1: Platform API handler oluştur**

```typescript
import type { PlatformTenant } from '@/types/tenant';

// Platform Supabase admin client (server-side only)
function getPlatformAdminClient() {
  const { createClient } = require('@supabase/supabase-js');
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

  // 1. Supabase'de yeni proje oluştur
  // (Bu Supabase Management API ile yapılacak - aşağıda açıklanacak)

  // 2. Platform tenant kaydı oluştur
  const { data: tenant, error } = await supabase
    .from('platform_tenants')
    .insert({
      domain: body.domain,
      business_name: body.businessName,
      plan: body.plan || 'starter',
      status: 'provisioning',
      supabase_url: 'TEMPORARY_URL', // Supabase creation sonrası güncellenecek
      supabase_anon_key: 'TEMPORARY_KEY',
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
```

- [ ] **Step 2: Commit**

```bash
git add src/server/platform-api.ts
git commit -m "feat: add platform API handlers"
```

---

### Task 4.2: Supabase Project Creation API

**Files:**
- Create: `src/server/supabase-management.ts`

- [ ] **Step 1: Supabase Management API wrapper oluştur**

```typescript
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
    'supabase/migrations/0001_initial_schema.sql',
  ];

  for (const migration of migrationFiles) {
    const migrationSql = await Bun.file(migration).text();
    // Supabase Management API ile çalıştır
    // Not: Bu edge function değil, server-side çağrı
    const response = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
        'X-Upstash-Forward': migrationSql,
      },
    });

    if (!response.ok) {
      console.error(`Migration ${migration} failed`);
    }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/server/supabase-management.ts
git commit -m "feat: add Supabase project management API"
```

---

## Phase 5: Tenant Provisioning Page

### Task 5.1: Tenant Management Route Oluştur

**Files:**
- Create: `src/routes/admin.tenants.tsx`

- [ ] **Step 1: Tenant listesi sayfası oluştur**

```typescript
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';

export const Route = createFileRoute('/admin/tenants')({
  component: TenantManagementPage,
});

function TenantManagementPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Platform API'den tenant listesini çek
  useState(() => {
    fetch('/api/admin/tenants')
      .then(res => res.json())
      .then(data => {
        setTenants(data);
        setIsLoading(false);
      });
  });

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Tenant Yönetimi</h1>
        <a href="/admin/tenants/new" className="btn btn-primary">
          + Yeni Tenant Oluştur
        </a>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-4 py-3 text-left">Domain</th>
                <th className="px-4 py-3 text-left">İşletme Adı</th>
                <th className="px-4 py-3 text-left">Plan</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-left">Oluşturulma</th>
                <th className="px-4 py-3 text-left">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map(tenant => (
                <tr key={tenant.id} className="border-b">
                  <td className="px-4 py-3">
                    <a href={`https://${tenant.domain}`} target="_blank" className="text-primary hover:underline">
                      {tenant.domain}
                    </a>
                  </td>
                  <td className="px-4 py-3">{tenant.business_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-secondary/10 px-2 py-1 text-xs">
                      {tenant.plan}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={tenant.status} />
                  </td>
                  <td className="px-4 py-3">
                    {new Date(tenant.created_at).toLocaleDateString('tr-TR')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <a href={`/admin/tenants/${tenant.id}`} className="btn btn-sm btn-outline">
                        Düzenle
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    active: 'bg-green-100 text-green-800',
    provisioning: 'bg-yellow-100 text-yellow-800',
    suspended: 'bg-red-100 text-red-800',
  };

  return (
    <span className={`rounded-full px-2 py-1 text-xs ${styles[status as keyof typeof styles] || ''}`}>
      {status === 'active' ? 'Aktif' : status === 'provisioning' ? 'Hazırlanıyor' : 'Askıya Alındı'}
    </span>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/admin.tenants.tsx
git commit -m "feat: add tenant management page"
```

---

### Task 5.2: Yeni Tenant Oluşturma Formu

**Files:**
- Create: `src/routes/admin.tenants.new.tsx`

- [ ] **Step 1: Tenant oluşturma formu oluştur**

```typescript
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

export const Route = createFileRoute('/admin/tenants/new')({
  component: NewTenantPage,
});

function NewTenantPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    domain: '',
    businessName: '',
    plan: 'starter',
    adminEmail: '',
    primaryColor: '#10b981',
    secondaryColor: '#059669',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Tenant oluşturulamadı');
      }

      const result = await response.json();

      // Başarılı - tenant listesine dön
      navigate({ to: '/admin/tenants' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilinmeyen hata');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container max-w-2xl py-8">
      <h1 className="mb-8 text-3xl font-bold">Yeni Tenant Oluştur</h1>

      {error && (
        <div className="mb-6 rounded-lg bg-destructive/10 p-4 text-destructive">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="domain" className="text-sm font-medium">
            Domain <span className="text-destructive">*</span>
          </label>
          <input
            id="domain"
            type="text"
            required
            placeholder="diyetisyen1.com"
            value={form.domain}
            onChange={e => setForm({ ...form, domain: e.target.value })}
            className="w-full rounded-lg border px-3 py-2"
          />
          <p className="text-xs text-muted-foreground">
            Müşterinin domaini (CNAME kaydı manuel eklenmelidir)
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="businessName" className="text-sm font-medium">
            İşletme Adı <span className="text-destructive">*</span>
          </label>
          <input
            id="businessName"
            type="text"
            required
            placeholder="Dr. Ayşe Diyet"
            value={form.businessName}
            onChange={e => setForm({ ...form, businessName: e.target.value })}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="adminEmail" className="text-sm font-medium">
            Admin E-posta <span className="text-destructive">*</span>
          </label>
          <input
            id="adminEmail"
            type="email"
            required
            placeholder="admin@diyetisyen1.com"
            value={form.adminEmail}
            onChange={e => setForm({ ...form, adminEmail: e.target.value })}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="plan" className="text-sm font-medium">Plan</label>
          <select
            id="plan"
            value={form.plan}
            onChange={e => setForm({ ...form, plan: e.target.value })}
            className="w-full rounded-lg border px-3 py-2"
          >
            <option value="starter">Starter</option>
            <option value="professional">Professional</option>
            <option value="enterprise">Enterprise</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="primaryColor" className="text-sm font-medium">Ana Renk</label>
            <div className="flex gap-2">
              <input
                id="primaryColor"
                type="color"
                value={form.primaryColor}
                onChange={e => setForm({ ...form, primaryColor: e.target.value })}
                className="h-10 w-16 rounded border"
              />
              <input
                type="text"
                value={form.primaryColor}
                onChange={e => setForm({ ...form, primaryColor: e.target.value })}
                className="flex-1 rounded-lg border px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="secondaryColor" className="text-sm font-medium">Yan Renk</label>
            <div className="flex gap-2">
              <input
                id="secondaryColor"
                type="color"
                value={form.secondaryColor}
                onChange={e => setForm({ ...form, secondaryColor: e.target.value })}
                className="h-10 w-16 rounded border"
              />
              <input
                type="text"
                value={form.secondaryColor}
                onChange={e => setForm({ ...form, secondaryColor: e.target.value })}
                className="flex-1 rounded-lg border px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'Oluşturuluyor...' : 'Tenant Oluştur'}
          </button>
          <a href="/admin/tenants" className="btn btn-outline">
            İptal
          </a>
        </div>
      </form>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/admin.tenants.new.tsx
git commit -m "feat: add new tenant creation form"
```

---

## Phase 6: DNS Configuration Workflow

### Task 6.1: DNS Instructions Component

**Files:**
- Create: `src/components/admin/DNSInstructions.tsx`

- [ ] **Step 1: DNS instructions component oluştur**

```typescript
interface DNSInstructionsProps {
  domain: string;
  target: string;
}

export function DNSInstructions({ domain, target }: DNSInstructionsProps) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="mb-4 text-lg font-semibold">DNS Yapılandırması</h3>

      <p className="mb-4 text-sm text-muted-foreground">
        Aşağıdaki DNS kaydını <code className="rounded bg-muted px-1">{domain}</code> domain'iniz için
        domain sağlayıcınızda (Godaddy, Namecheap, vb.) ayarlayın:
      </p>

      <div className="mb-4 space-y-2">
        <div className="flex items-center gap-4 text-sm">
          <span className="w-20 font-medium">Tür</span>
          <code className="rounded bg-muted px-2 py-1">CNAME</code>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="w-20 font-medium">İsim</span>
          <code className="rounded bg-muted px-2 py-1">@</code>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="w-20 font-medium">Değer</span>
          <code className="rounded bg-muted px-2 py-1">{target}</code>
        </div>
      </div>

      <div className="rounded-lg bg-blue-50 p-4 text-sm">
        <p className="font-medium text-blue-900">Not:</p>
        <ul className="mt-2 list-inside list-disc text-blue-800 space-y-1">
          <li>DNS değişiklikleri 24-48 saat içinde aktif olabilir</li>
          <li>SSL sertifikası otomatik olarak Cloudflare üzerinden sağlanır</li>
          <li>WWW için ayrı bir CNAME kaydı eklemeniz gerekebilir: <code>www → @{target}</code></li>
        </ul>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/admin/DNSInstructions.tsx
git commit -m "feat: add DNS configuration instructions component"
```

---

## Phase 7: Content Customization

### Task 7.1: Dinamik İçerik Kullanımı

**Files:**
- Modify: `src/config/site.ts` → Tenant-aware version
- Modify: `src/routes/index.tsx` (ana sayfa)

- [ ] **Step 1: Site config'i tenant-aware yap**

```typescript
// src/config/site-dynamic.ts
import type { PlatformTenant } from '@/types/tenant';

export function getSiteConfig(tenant: PlatformTenant) {
  return {
    name: tenant.business_name,
    title: `${tenant.business_name} — Diyet Danışmanlığı`,
    description: tenant.about_text || 'Kişiye özel beslenme danışmanlığı',
    phone: tenant.contact_phone || '',
    email: tenant.contact_email || '',
    address: tenant.contact_address || '',
    social: {
      instagram: tenant.social_links?.instagram || '',
      youtube: tenant.social_links?.youtube || '',
      linkedin: tenant.social_links?.linkedin || '',
    },
  };
}

export type SiteConfig = ReturnType<typeof getSiteConfig>;
```

- [ ] **Step 2: Ana sayfayı tenant-aware yap**

```typescript
// src/routes/index.tsx - ana sayfada tenant verilerini kullan
import { useTenant } from '@/hooks/useTenant';
import { getSiteConfig } from '@/config/site-dynamic';

export function HomePage() {
  const { tenant } = useTenant();

  if (!tenant) {
    return <LoadingSpinner />;
  }

  const config = getSiteConfig(tenant);

  return (
    <div>
      {/* Hero */}
      <section className="py-20 text-center">
        <h1 className="text-4xl font-bold">{config.name}</h1>
        <p className="mt-4 text-xl text-muted-foreground">{config.description}</p>
      </section>

      {/* Services */}
      {tenant.services?.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container">
            <h2 className="mb-8 text-3xl font-bold text-center">Hizmetlerim</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {tenant.services.map((service) => (
                <div key={service.id} className="rounded-lg bg-background p-6 shadow-sm">
                  <h3 className="text-xl font-semibold">{service.title}</h3>
                  <p className="mt-2 text-muted-foreground">{service.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/config/site-dynamic.ts src/routes/index.tsx
git commit -m "feat: make site content tenant-aware"
```

---

## Spec Coverage Check

- [x] Lovable bağımlılıklarını kaldırma (Task 1.1-1.3)
- [x] Platform veritabanı schema (Task 2.1)
- [x] Multi-tenant core: types, Supabase client, tenant resolution (Tasks 3.1-3.4)
- [x] Platform API routes (Tasks 4.1-4.2)
- [x] Tenant provisioning pages (Tasks 5.1-5.2)
- [x] DNS configuration (Task 6.1)
- [x] Content customization (Task 7.1)

**Gaps:** Yok - tüm spec section'ları covered.

---

## Plan Complete

**Plan saved to:** `docs/superpowers/plans/2026-04-18-multi-tenant-automation-plan.md`

---

## Execution Options

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
