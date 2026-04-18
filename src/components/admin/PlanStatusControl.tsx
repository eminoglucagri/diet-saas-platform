import { useState } from "react";
import { Pause, Play, Archive, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { setPlanStatus } from "@/server/adaptive.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Status = "active" | "paused" | "archived";

export function PlanStatusControl({
  planId,
  currentStatus,
  planTitle,
  onChanged,
}: {
  planId: string;
  currentStatus: Status;
  planTitle: string;
  onChanged?: (newStatus: Status) => void;
}) {
  const setStatus = useServerFn(setPlanStatus);
  const [pending, setPending] = useState<Status | null>(null);

  async function change(next: Status) {
    if (next === currentStatus) return;
    if (next === "archived" && !confirm(`"${planTitle}" planını arşivlemek istediğinize emin misiniz?`)) return;
    setPending(next);
    try {
      await setStatus({ data: { planId, status: next } });
      const labels: Record<Status, string> = {
        active: "aktif edildi",
        paused: "duraklatıldı",
        archived: "arşivlendi",
      };
      toast.success(`Plan ${labels[next]}`);
      onChanged?.(next);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setPending(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {currentStatus === "paused" ? (
        <Button
          size="sm"
          onClick={() => change("active")}
          disabled={pending !== null}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {pending === "active" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Play className="mr-1 h-3.5 w-3.5" />}
          Devam Ettir
        </Button>
      ) : currentStatus === "active" ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => change("paused")}
          disabled={pending !== null}
        >
          {pending === "paused" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Pause className="mr-1 h-3.5 w-3.5" />}
          Duraklat
        </Button>
      ) : null}

      {currentStatus !== "archived" && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => change("archived")}
          disabled={pending !== null}
          className="text-muted-foreground hover:text-destructive"
        >
          {pending === "archived" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Archive className="mr-1 h-3.5 w-3.5" />}
          Arşivle
        </Button>
      )}

      <span className="ml-auto text-xs text-muted-foreground">
        Durum: <strong className="text-foreground">{currentStatus === "active" ? "Aktif" : currentStatus === "paused" ? "Duraklatıldı" : "Arşiv"}</strong>
      </span>
    </div>
  );
}
