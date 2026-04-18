import type { PlatformTenant } from '@/types/tenant';

export function getSiteConfig(tenant: PlatformTenant) {
  return {
    name: tenant.business_name,
    title: `${tenant.business_name} — Diyet Danışmanlığı`,
    description: tenant.about_text || 'Kişiye özel beslenme danışmanlığı',
    tagline: 'Bilimsel temelli, kişiye özel beslenme danışmanlığı',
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
