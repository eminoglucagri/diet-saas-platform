import { useRef, useState } from "react";
import { Camera, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Analysis = {
  name?: string;
  portion?: string;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  confidence?: number;
  notes?: string;
};

export function MealPhotoDialog({
  open,
  onOpenChange,
  mealLabel,
  plannedKcal,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mealLabel: string;
  plannedKcal: number | null;
  onConfirm: (data: {
    actualKcal: number;
    actualProteinG?: number;
    actualCarbsG?: number;
    actualFatG?: number;
    notes: string;
    photoBase64?: string;
    aiAnalyzed: boolean;
    aiConfidence?: number;
  }) => Promise<void> | void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [base64, setBase64] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setPreviewUrl(null);
    setBase64(null);
    setAnalysis(null);
    setNotes("");
    setAnalyzing(false);
    setSubmitting(false);
  }

  function handleFile(file: File | null) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Dosya çok büyük (maks 8 MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setPreviewUrl(dataUrl);
      // Strip data:image/...;base64, prefix
      const b64 = dataUrl.split(",")[1] ?? "";
      setBase64(b64);
      // Auto-analyze
      await analyze(b64);
    };
    reader.readAsDataURL(file);
  }

  async function analyze(b64: string) {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-food-vision", {
        body: { imageBase64: b64, description: notes || undefined },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      setAnalysis(data?.analysis ?? null);
      toast.success("Fotoğraf analiz edildi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error("Analiz hatası: " + msg);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleConfirm() {
    if (!analysis?.calories) {
      toast.error("Kalori bilgisi alınamadı");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm({
        actualKcal: Math.round(analysis.calories),
        actualProteinG: analysis.protein_g != null ? Math.round(analysis.protein_g) : undefined,
        actualCarbsG: analysis.carbs_g != null ? Math.round(analysis.carbs_g) : undefined,
        actualFatG: analysis.fat_g != null ? Math.round(analysis.fat_g) : undefined,
        notes: [analysis.name, notes].filter(Boolean).join(" — "),
        photoBase64: base64 ?? undefined,
        aiAnalyzed: true,
        aiConfidence: analysis.confidence,
      });
      reset();
      onOpenChange(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error("Kaydedilemedi: " + msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Fotoğrafla logla — {mealLabel}</DialogTitle>
        </DialogHeader>

        {!previewUrl && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Yemeğinin fotoğrafını çek ya da yükle. AI kalori ve makro değerlerini tahmin edecek.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-24 flex-col gap-2"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-6 w-6" />
                <span className="text-xs">Kamera</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-24 flex-col gap-2"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-6 w-6" />
                <span className="text-xs">Galeriden seç</span>
              </Button>
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
          </div>
        )}

        {previewUrl && (
          <div className="space-y-3">
            <div className="relative">
              <img
                src={previewUrl}
                alt="Yemek"
                className="max-h-64 w-full rounded-lg border border-border object-cover"
              />
              <button
                type="button"
                className="absolute right-2 top-2 rounded-full bg-background/80 p-1 hover:bg-background"
                onClick={reset}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {analyzing && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> Yapay zeka fotoğrafı analiz ediyor...
              </div>
            )}

            {analysis && !analyzing && (
              <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
                {analysis.name && <p className="font-semibold">{analysis.name}</p>}
                {analysis.portion && <p className="text-xs text-muted-foreground">{analysis.portion}</p>}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span>
                    <strong className="text-foreground text-base">{Math.round(analysis.calories ?? 0)}</strong> kcal
                  </span>
                  {analysis.protein_g != null && <span>P {Math.round(analysis.protein_g)}g</span>}
                  {analysis.carbs_g != null && <span>K {Math.round(analysis.carbs_g)}g</span>}
                  {analysis.fat_g != null && <span>Y {Math.round(analysis.fat_g)}g</span>}
                </div>
                {plannedKcal != null && analysis.calories != null && (
                  <p className="text-xs text-muted-foreground">
                    Planlanmıştı: {plannedKcal} kcal · Sapma:{" "}
                    <strong className={analysis.calories > plannedKcal ? "text-amber-600" : "text-emerald-600"}>
                      {analysis.calories > plannedKcal ? "+" : ""}
                      {Math.round(analysis.calories - plannedKcal)} kcal
                    </strong>
                  </p>
                )}
                {analysis.notes && (
                  <p className="rounded-md bg-muted/40 p-2 text-xs italic">{analysis.notes}</p>
                )}
                {analysis.confidence != null && (
                  <p className="text-[10px] text-muted-foreground">
                    Güven: %{Math.round(analysis.confidence * 100)}
                  </p>
                )}
              </div>
            )}

            <div>
              <Label htmlFor="photoNotes" className="text-xs">
                Not (opsiyonel)
              </Label>
              <Textarea
                id="photoNotes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ek bilgi..."
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            İptal
          </Button>
          {previewUrl && analysis && !analyzing && (
            <Button onClick={handleConfirm} disabled={submitting}>
              {submitting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : null}
              Kaydet ({Math.round(analysis.calories ?? 0)} kcal)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
