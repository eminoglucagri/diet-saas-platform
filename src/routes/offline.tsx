import { createFileRoute, Link } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";

export const Route = createFileRoute("/offline")({
  head: () => ({ meta: [{ title: "Çevrimdışı" }, { name: "robots", content: "noindex" }] }),
  component: OfflinePage,
});

function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <WifiOff className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground">Çevrimdışısın</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          İnternet bağlantın olmadığı için bu sayfa şu an açılamıyor. Bağlantın geri geldiğinde
          otomatik olarak senkronize edilecek.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={() => location.reload()}
            className="inline-flex items-center justify-center rounded-md bg-brand px-4 py-2 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90"
          >
            Tekrar dene
          </button>
          <Link
            to="/panel"
            className="inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Panele git
          </Link>
        </div>
      </div>
    </div>
  );
}
