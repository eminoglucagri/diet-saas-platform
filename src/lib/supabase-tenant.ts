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