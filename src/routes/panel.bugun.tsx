import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, SkipForward, Loader2, RefreshCw, Sparkles, Flame, PauseCircle, Camera } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { MealPhotoDialog } from "@/components/panel/MealPhotoDialog";
import {
  materializeDailySchedule,
  logMealAction,
  adaptRemainingMeals,
  computeDailyComplianceFn,
  getTodaySchedule,
} from "@/server/adaptive.functions";

export const Route = createFileRoute("/panel/bugun")({
  head: () => ({ meta: [{ title: "Bugün — Danışan Paneli" }, { name: "robots", content: "noindex" }] }),
  component: BugunPage,
});

const MEAL_LABELS: Record<string, string> = {
  breakfast: "Kahvaltı",
  morning_snack: "Ara öğün (sabah)",
  lunch: "Öğle",
  afternoon_snack: "Ara öğün (ikindi)",
  dinner: "Akşam",
  evening_snack: "Gece ara öğünü",
};

type Meal = {
  id: string;
  meal_index: number;
  meal_type: string;
  planned_name: string | null;
  planned_kcal: number | null;
  planned_protein_g: number | null;
  planned_carbs_g: number | null;
  planned_fat_g: number | null;
  status: string;
  actual_kcal: number | null;
  adapted: boolean;
  adapted_from_kcal: number | null;
  adaptation_reason: string | null;
};

type Plan = {
  id: string;
  title: string;
  daily_calorie_target: number | null;
  protein_g: number | null;
  status: string;
  adaptive_enabled: boolean;
} | null;

type Summary = {
  compliance_pct: number | null;
  engagement_status: string;
  silent_days_streak: number;
  streak_day_number: number;
  total_actual_kcal: number | null;
  total_planned_kcal: number | null;
} | null;

function BugunPage() {
  const { user, loading: authLoading } = useAuth();
  const [plan, setPlan] = useState<Plan>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [summary, setSummary] = useState<Summary>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [deviationOpen, setDeviationOpen] = useState<Meal | null>(null);
  const [photoOpen, setPhotoOpen] = useState<Meal | null>(null);
  const [devKcal, setDevKcal] = useState("");
  const [devNotes, setDevNotes] = useState("");

  const materialize = useServerFn(materializeDailySchedule);
  const logAction = useServerFn(logMealAction);
  const adapt = useServerFn(adaptRemainingMeals);
  const computeSummary = useServerFn(computeDailyComplianceFn);
  const fetchToday = useServerFn(getTodaySchedule);

  const reload = async () => {
    setLoading(true);
    try {
      const result = await fetchToday({ data: {} });
      setPlan(result.plan as Plan);
      setMeals(result.meals as Meal[]);
      setSummary(result.summary as Summary);
      setClientId(result.clientId);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const m = await materialize({ data: {} });
        if (m.materialized > 0) {
          toast.success(`Bugünkü ${m.materialized} öğünün hazırlandı`);
        }
      } catch (e) {
        // No active plan etc — silent
        console.log("Materialize info:", e);
      }
      await reload();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleAction = async (
    meal: Meal,
    action: "followed" | "deviated" | "skipped",
    extras: {
      actualKcal?: number;
      actualProteinG?: number;
      actualCarbsG?: number;
      actualFatG?: number;
      notes?: string;
      foodLogId?: string;
    } = {}
  ) => {
    setActingId(meal.id);
    try {
      await logAction({
        data: {
          scheduleId: meal.id,
          action,
          actualKcal: extras.actualKcal,
          actualProteinG: extras.actualProteinG,
          actualCarbsG: extras.actualCarbsG,
          actualFatG: extras.actualFatG,
          notes: extras.notes,
          foodLogId: extras.foodLogId,
        },
      });
      const adaptResult = await adapt({ data: {} });
      if (adaptResult.adapted && adaptResult.adapted.length > 0) {
        toast.info(`${adaptResult.adapted.length} öğünün kalan plana göre yeniden ayarlandı`);
      }
      if (adaptResult.warnings && adaptResult.warnings.length > 0) {
        toast.warning(adaptResult.warnings.join(" • "));
      }
      await computeSummary({ data: {} });

      switch (action) {
        case "followed":
          toast.success("Harika! Öğünün kaydedildi 🎯");
          break;
        case "deviated":
          toast.success("Kaydedildi. Plan kalanı güncellendi.");
          break;
        case "skipped":
          toast.message("Öğün atlandı olarak işaretlendi");
          break;
      }
      await reload();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error("Hata: " + msg);
    } finally {
      setActingId(null);
    }
  };

  const totals = useMemo(() => {
    const target = plan?.daily_calorie_target ?? 0;
    const list = Array.isArray(meals) ? meals : [];
    const consumed = list
      .filter((m) => m.status !== "skipped")
      .reduce((s, m) => s + (Number(m.actual_kcal) || 0), 0);
    const remaining = Math.max(0, target - consumed);
    const pct = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;
    return { target, consumed, remaining, pct };
  }, [plan, meals]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Card>
          <CardHeader>
            <CardTitle>Aktif diyet planın yok</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Diyetisyenin senin için bir plan oluşturduğunda burada görünecek.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (plan.status === "paused") {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PauseCircle className="h-5 w-5 text-muted-foreground" /> Planın duraklatıldı
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-muted-foreground">
            <p>Diyetisyenin planını geçici olarak duraklattı. Yakında seninle iletişime geçecek.</p>
            <p>Bu süre boyunca log girişin açık kalır; istersen yediklerini günlüğe yazabilirsin.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 space-y-4">
      {/* Header summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-xl">Bugün</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={reload}>
              <RefreshCw className="mr-2 h-4 w-4" /> Yenile
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {totals.consumed} / {totals.target} kcal
              </span>
              <span className="font-medium">%{totals.pct}</span>
            </div>
            <Progress value={totals.pct} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">
              Kalan: {totals.remaining} kcal
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {summary?.compliance_pct !== null && summary?.compliance_pct !== undefined && (
              <Badge variant="secondary" className="gap-1">
                Uyum: %{Math.round(summary.compliance_pct)}
              </Badge>
            )}
            {summary?.streak_day_number ? (
              <Badge variant="secondary" className="gap-1">
                <Flame className="h-3 w-3" /> {summary.streak_day_number} gün streak
              </Badge>
            ) : null}
            {plan.adaptive_enabled && (
              <Badge variant="outline" className="gap-1">
                <Sparkles className="h-3 w-3" /> Adaptif plan
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Meals */}
      {!Array.isArray(meals) || meals.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Bu güne ait öğün bulunamadı.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              busy={actingId === meal.id}
              onFollowed={() => handleAction(meal, "followed")}
              onSkipped={() => handleAction(meal, "skipped")}
              onDeviated={() => {
                setDeviationOpen(meal);
                setDevKcal(String(meal.planned_kcal ?? ""));
                setDevNotes("");
              }}
              onPhoto={() => setPhotoOpen(meal)}
            />
          ))}
        </div>
      )}

      {/* Photo / AI dialog */}
      <MealPhotoDialog
        open={!!photoOpen}
        onOpenChange={(o) => !o && setPhotoOpen(null)}
        mealLabel={photoOpen ? MEAL_LABELS[photoOpen.meal_type] ?? photoOpen.meal_type : ""}
        plannedKcal={photoOpen?.planned_kcal ?? null}
        onConfirm={async (data) => {
          if (!photoOpen || !clientId) return;
          // Insert food log first (with optional photo upload to storage)
          let photoUrl: string | null = null;
          if (data.photoBase64) {
            try {
              const bytes = Uint8Array.from(atob(data.photoBase64), (c) => c.charCodeAt(0));
              const path = `${clientId}/${photoOpen.id}-${Date.now()}.jpg`;
              const { error: upErr } = await supabase.storage
                .from("food-photos")
                .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
              if (!upErr) photoUrl = path;
            } catch (e) {
              console.warn("Foto yüklenemedi:", e);
            }
          }
          const { data: log, error: logErr } = await supabase
            .from("food_logs")
            .insert({
              client_id: clientId,
              schedule_id: photoOpen.id,
              meal_type: photoOpen.meal_type as "breakfast" | "lunch" | "dinner" | "morning_snack" | "afternoon_snack" | "evening_snack",
              calories: data.actualKcal,
              protein_g: data.actualProteinG ?? null,
              carbs_g: data.actualCarbsG ?? null,
              fat_g: data.actualFatG ?? null,
              description: data.notes || null,
              photo_url: photoUrl,
              ai_analyzed: data.aiAnalyzed,
              ai_confidence: data.aiConfidence ?? null,
            })
            .select("id")
            .single();
          if (logErr) {
            toast.error("Log kaydedilemedi: " + logErr.message);
            return;
          }
          const plannedK = photoOpen.planned_kcal ?? 0;
          const tolerance = Math.max(50, plannedK * 0.1);
          const action: "followed" | "deviated" =
            Math.abs(data.actualKcal - plannedK) <= tolerance ? "followed" : "deviated";
          await handleAction(photoOpen, action, {
            actualKcal: data.actualKcal,
            actualProteinG: data.actualProteinG,
            actualCarbsG: data.actualCarbsG,
            actualFatG: data.actualFatG,
            notes: data.notes,
            foodLogId: log?.id,
          });
        }}
      />

      {/* Deviation dialog */}
      <Dialog open={!!deviationOpen} onOpenChange={(o) => !o && setDeviationOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Farklı yedim — {deviationOpen ? MEAL_LABELS[deviationOpen.meal_type] : ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="devKcal">Tahmini kalori (kcal)</Label>
              <Input
                id="devKcal"
                type="number"
                value={devKcal}
                onChange={(e) => setDevKcal(e.target.value)}
                placeholder="Örn: 650"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Planlanmıştı: {deviationOpen?.planned_kcal ?? "—"} kcal
              </p>
            </div>
            <div>
              <Label htmlFor="devNotes">Not (opsiyonel)</Label>
              <Textarea
                id="devNotes"
                rows={3}
                value={devNotes}
                onChange={(e) => setDevNotes(e.target.value)}
                placeholder="Ne yedin, nerede vs."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeviationOpen(null)}>İptal</Button>
            <Button
              onClick={async () => {
                if (!deviationOpen) return;
                const k = Number(devKcal);
                if (!Number.isFinite(k) || k < 0) {
                  toast.error("Geçerli bir kalori değeri gir");
                  return;
                }
                const m = deviationOpen;
                setDeviationOpen(null);
                await handleAction(m, "deviated", { actualKcal: k, notes: devNotes });
              }}
            >
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MealCard({
  meal,
  busy,
  onFollowed,
  onSkipped,
  onDeviated,
  onPhoto,
}: {
  meal: Meal;
  busy: boolean;
  onFollowed: () => void;
  onSkipped: () => void;
  onDeviated: () => void;
  onPhoto: () => void;
}) {
  const isDone = meal.status !== "planned";
  const statusBadge = (() => {
    switch (meal.status) {
      case "completed":
        return <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" /> Uydun</Badge>;
      case "deviated":
        return <Badge variant="secondary" className="gap-1"><AlertCircle className="h-3 w-3" /> Farklı yedin</Badge>;
      case "skipped":
        return <Badge variant="outline" className="gap-1"><SkipForward className="h-3 w-3" /> Atlandı</Badge>;
      default:
        return null;
    }
  })();

  return (
    <Card className={isDone ? "opacity-90" : ""}>
      <CardContent className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{MEAL_LABELS[meal.meal_type] ?? meal.meal_type}</h3>
              {statusBadge}
              {meal.adapted && (
                <Badge variant="outline" className="gap-1">
                  <Sparkles className="h-3 w-3" /> {meal.adapted_from_kcal ?? "?"}→{meal.planned_kcal} kcal
                </Badge>
              )}
            </div>
            {meal.planned_name && (
              <p className="mt-1 text-sm text-muted-foreground">{meal.planned_name}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span><strong className="text-foreground">{meal.planned_kcal ?? "—"}</strong> kcal</span>
              {meal.planned_protein_g != null && <span>P {meal.planned_protein_g}g</span>}
              {meal.planned_carbs_g != null && <span>K {meal.planned_carbs_g}g</span>}
              {meal.planned_fat_g != null && <span>Y {meal.planned_fat_g}g</span>}
            </div>
            {meal.adapted && meal.adaptation_reason && (
              <p className="mt-2 text-xs text-muted-foreground">{meal.adaptation_reason}</p>
            )}
          </div>
        </div>

        {!isDone && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={onFollowed}>
              {busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <CheckCircle2 className="mr-1 h-3 w-3" />}
              Uydum
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={onPhoto}>
              <Camera className="mr-1 h-3 w-3" />
              Foto ile logla
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={onDeviated}>
              <AlertCircle className="mr-1 h-3 w-3" />
              Farklı yedim
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={onSkipped}>
              <SkipForward className="mr-1 h-3 w-3" />
              Atladım
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
