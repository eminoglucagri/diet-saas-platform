import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/tenants/")({
  component: TenantManagementPage,
});

function TenantManagementPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/tenants")
      .then((res) => res.json())
      .then((data) => {
        setTenants(data);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Tenant Yönetimi</h1>
        <a
          href="/admin/tenants/new"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-foreground hover:bg-brand/90"
        >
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
              {tenants.map((tenant) => (
                <tr key={tenant.id} className="border-b">
                  <td className="px-4 py-3">
                    <a
                      href={`https://${tenant.domain}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand hover:underline"
                    >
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
                    {new Date(tenant.created_at).toLocaleDateString("tr-TR")}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <a
                        href={`/admin/tenants/${tenant.id}`}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
                      >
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
    active: "bg-green-100 text-green-800",
    provisioning: "bg-yellow-100 text-yellow-800",
    suspended: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={`rounded-full px-2 py-1 text-xs ${
        styles[status as keyof typeof styles] || ""
      }`}
    >
      {status === "active"
        ? "Aktif"
        : status === "provisioning"
          ? "Hazırlanıyor"
          : "Askıya Alındı"}
    </span>
  );
}