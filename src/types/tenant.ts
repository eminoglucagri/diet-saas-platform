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