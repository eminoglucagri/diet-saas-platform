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
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isSubmitting ? 'Oluşturuluyor...' : 'Tenant Oluştur'}
          </button>
          <a href="/admin/tenants" className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent">
            İptal
          </a>
        </div>
      </form>
    </div>
  );
}