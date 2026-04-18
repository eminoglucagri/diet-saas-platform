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
