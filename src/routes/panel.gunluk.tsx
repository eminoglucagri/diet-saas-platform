import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Sparkles, Trash2, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/panel/gunluk")({
  component: FoodDiary,
});

type MealType =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "evening_snack";

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Kahvaltı",
  morning_snack: "Ara öğün (sabah)",
  lunch: "Öğle",
  afternoon_snack: "Ara öğün (öğleden sonra)",
  dinner: "Akşam",
  evening_snack: "Gece",
};

type FoodLog = {
  id: string;
  client_id: string;
  log_date: string;
  meal_type: MealType;
  description: string | null;
  photo_url: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  ai_analyzed: boolean;
  ai_confidence: number | null;
  dietitian_comment: string | null;
  dietitian_commented_at: string | null;
  created_at: string;
};

function FoodDiary() {
  const { user } = useAuth();
  const [clientId, setClientId] = useState<string | null>(null);
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [description, setDescription] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [aiResult, setAiResult] = useState<{
    name?: string;
    portion?: string;
    calories?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
    confidence?: number;
    notes?: string;
  } | null>(null);
  const [planProgress, setPlanProgress] = useState<{
    target: number;
    consumed_today: number;
    this_meal: number;
    remaining_after: number;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const c = await supabase
        .from("clients")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!c.data) {
        setLoading(false);
        return;
      }
      setClientId(c.data.id);
      await loadLogs(c.data.id);
      setLoading(false);
    })();
  }, [user]);

  async function loadLogs(cid: string) {
    const { data } = await supabase
      .from("food_logs")
      .select("*")
      .eq("client_id", cid)
      .order("created_at", { ascending: false })
      .limit(50);
    setLogs((data ?? []) as FoodLog[]);
  }

  function pickFile(file: File) {
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
    setAiResult(null);
  }

  async function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1] ?? "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function analyzePhoto() {
    if (!photoFile) return toast.error("Önce fotoğraf seçin.");
    setAnalyzing(true);
    try {
      const base64 = await fileToBase64(photoFile);
      const { data, error } = await supabase.functions.invoke("ai-food-vision", {
        body: { imageBase64: base64, description: description || undefined },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAiResult(data.analysis);
      setPlanProgress(data.planProgress ?? null);
      toast.success("AI analizi hazır — kaydetmeden değerleri düzenleyebilirsin.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function saveLog() {
    if (!clientId || !user) return;
    if (!photoFile && !description.trim() && !aiResult) {
      return toast.error("Açıklama veya fotoğraf ekleyin.");
    }
    setSaving(true);
    try {
      // Photo upload requires online — if offline, queue text-only log
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      let photoPath: string | null = null;
      if (photoFile && !offline) {
        const ext = photoFile.name.split(".").pop() || "jpg";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const up = await supabase.storage
          .from("food-photos")
          .upload(path, photoFile, { upsert: false, contentType: photoFile.type });
        if (up.error) throw up.error;
        photoPath = up.data.path;
      }

      const finalDesc =
        description.trim() || (aiResult?.name ? `${aiResult.name}${aiResult.portion ? ` — ${aiResult.portion}` : ""}` : null);

      const payload = {
        client_id: clientId,
        meal_type: mealType,
        description: finalDesc,
        photo_url: photoPath,
        calories: aiResult?.calories ?? null,
        protein_g: aiResult?.protein_g ?? null,
        carbs_g: aiResult?.carbs_g ?? null,
        fat_g: aiResult?.fat_g ?? null,
        ai_analyzed: !!aiResult,
        ai_confidence: aiResult?.confidence ?? null,
      };

      if (offline) {
        const { enqueue } = await import("@/lib/outbox");
        await enqueue({ table: "food_logs", op: "insert", payload });
        toast.message("Çevrimdışı kaydedildi — bağlantı gelince gönderilecek.");
      } else {
        const { error } = await supabase.from("food_logs").insert(payload);
        if (error) throw error;
        toast.success("Günlüğe eklendi.");
      }

      setDescription("");
      setPhotoFile(null);
      setPhotoPreview(null);
      setAiResult(null);
      setPlanProgress(null);
      if (fileRef.current) fileRef.current.value = "";
      if (!offline) await loadLogs(clientId);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteLog(id: string, photo: string | null) {
    if (!confirm("Bu günlüğü silmek istediğine emin misin?")) return;
    if (photo) await supabase.storage.from("food-photos").remove([photo]);
    const { error } = await supabase.from("food_logs").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setLogs((prev) => prev.filter((l) => l.id !== id));
    toast.success("Silindi.");
  }

  function photoSrc(path: string | null): string | null {
    if (!path) return null;
    const { data } = supabase.storage.from("food-photos").getPublicUrl(path);
    return data.publicUrl;
  }

  // Group logs by date
  const grouped = logs.reduce<Record<string, FoodLog[]>>((acc, l) => {
    (acc[l.log_date] ??= []).push(l);
    return acc;
  }, {});

  if (loading) {
    return <main className="mx-auto max-w-md px-4 pt-6 text-sm text-muted-foreground">Yükleniyor…</main>;
  }

  if (!clientId) {
    return (
      <main className="mx-auto max-w-md px-4 pt-6">
        <h1 className="mb-3 text-xl font-bold">Yemek Günlüğü</h1>
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Diyetisyeniniz sizi sisteme ekledikten sonra günlük tutabilirsiniz.
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <h1 className="mb-3 text-xl font-bold">Yemek Günlüğü</h1>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">Yeni öğün ekle</h2>

        <div className="space-y-3">
          <div>
            <Label htmlFor="meal" className="text-xs">Öğün</Label>
            <Select value={mealType} onValueChange={(v) => setMealType(v as MealType)}>
              <SelectTrigger id="meal"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                  <SelectItem key={m} value={m}>{MEAL_LABELS[m]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="desc" className="text-xs">Açıklama (opsiyonel)</Label>
            <Textarea
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Örn: 2 dilim tam buğday ekmeği, 1 yumurta, peynir"
              rows={2}
            />
          </div>

          <div>
            <Label htmlFor="photo" className="text-xs">Fotoğraf</Label>
            <Input
              id="photo"
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) pickFile(f);
              }}
            />
            {photoPreview && (
              <div className="mt-2 overflow-hidden rounded-lg border border-border">
                <img src={photoPreview} alt="Önizleme" className="max-h-56 w-full object-cover" />
              </div>
            )}
          </div>

          {photoFile && (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={analyzePhoto}
              disabled={analyzing}
            >
              {analyzing ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> AI analiz ediyor…</>
              ) : (
                <><Sparkles className="mr-2 h-4 w-4" /> AI ile kalori tahmini</>
              )}
            </Button>
          )}

          {aiResult && (
            <div className="rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
              <p className="mb-1 font-semibold">{aiResult.name ?? "Yemek"}{aiResult.portion ? ` · ${aiResult.portion}` : ""}</p>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <Stat label="kcal" value={aiResult.calories} />
                <Stat label="P (g)" value={aiResult.protein_g} />
                <Stat label="K (g)" value={aiResult.carbs_g} />
                <Stat label="Y (g)" value={aiResult.fat_g} />
              </div>
              {aiResult.notes && <p className="mt-2 text-xs text-muted-foreground">{aiResult.notes}</p>}
              {typeof aiResult.confidence === "number" && (
                <p className="mt-1 text-[10px] text-muted-foreground">Güven: %{Math.round(aiResult.confidence * 100)}</p>
              )}
            </div>
          )}

          {planProgress && (
            <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold">Plan ilerlemesi</span>
                <span className="text-muted-foreground">
                  {planProgress.consumed_today + planProgress.this_meal} / {planProgress.target} kcal
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-background">
                <div
                  className="h-full bg-brand transition-all"
                  style={{
                    width: `${Math.min(100, ((planProgress.consumed_today + planProgress.this_meal) / planProgress.target) * 100)}%`,
                  }}
                />
              </div>
              <p className={`mt-1.5 ${planProgress.remaining_after < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                {planProgress.remaining_after >= 0
                  ? `Bu öğünden sonra ${planProgress.remaining_after} kcal hedefe yer kalır.`
                  : `Bu öğün hedefi ${Math.abs(planProgress.remaining_after)} kcal aşar.`}
              </p>
            </div>
          )}

          <Button onClick={saveLog} disabled={saving} className="w-full">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
            Günlüğe ekle
          </Button>
        </div>
      </section>

      <section className="mt-5 space-y-4 pb-4">
        {Object.keys(grouped).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Henüz kayıt yok. İlk öğününü ekle 🍽️
          </div>
        ) : (
          Object.entries(grouped).map(([date, items]) => {
            const totalCal = items.reduce((s, i) => s + (i.calories ?? 0), 0);
            return (
              <div key={date}>
                <div className="mb-2 flex items-baseline justify-between px-1">
                  <h3 className="text-sm font-semibold">
                    {new Date(date).toLocaleDateString("tr-TR", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </h3>
                  <span className="text-xs text-muted-foreground">{totalCal} kcal</span>
                </div>
                <ul className="space-y-2">
                  {items.map((l) => {
                    const src = photoSrc(l.photo_url);
                    return (
                      <li key={l.id} className="rounded-2xl border border-border bg-card p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="text-xs font-medium text-brand">{MEAL_LABELS[l.meal_type]}</p>
                            {l.description && <p className="mt-0.5 text-sm">{l.description}</p>}
                          </div>
                          <button
                            onClick={() => deleteLog(l.id, l.photo_url)}
                            className="text-muted-foreground hover:text-destructive"
                            aria-label="Sil"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {src && (
                          <img
                            src={src}
                            alt=""
                            className="mt-2 max-h-48 w-full rounded-lg object-cover"
                            loading="lazy"
                          />
                        )}
                        {(l.calories || l.protein_g || l.carbs_g || l.fat_g) && (
                          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-[11px]">
                            <Stat label="kcal" value={l.calories} />
                            <Stat label="P" value={l.protein_g} />
                            <Stat label="K" value={l.carbs_g} />
                            <Stat label="Y" value={l.fat_g} />
                          </div>
                        )}
                        {l.dietitian_comment && (
                          <div className="mt-2 rounded-lg bg-muted p-2 text-xs">
                            <p className="mb-0.5 flex items-center gap-1 font-semibold text-brand">
                              <MessageSquare className="h-3 w-3" /> Diyetisyen yorumu
                            </p>
                            <p className="whitespace-pre-wrap">{l.dietitian_comment}</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <div className="rounded-md bg-background/60 p-1.5">
      <div className="font-semibold">{value ?? "-"}</div>
      <div className="text-[9px] text-muted-foreground">{label}</div>
    </div>
  );
}
