// Danışan bağlamı yardımcısı — JWT'den kullanıcıyı çıkar, profil + aktif plan + son loglar getir.
import { createClient } from "jsr:@supabase/supabase-js@2";

export type ClientContext = {
  profile: {
    id: string;
    full_name: string;
    goal: string | null;
    allergies: string[] | null;
    dietary_preferences: string[] | null;
    health_conditions: string[] | null;
    height_cm: number | null;
    gender: string | null;
    birth_date: string | null;
    activity_level: string | null;
  };
  activePlan: {
    id: string;
    title: string;
    daily_calorie_target: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    plan_data: Record<string, unknown>;
    phase: string | null;
    method_customizations: Record<string, unknown>;
    method: {
      id: string;
      code: string;
      name: string;
      category: string;
      ai_prompt_template: string | null;
      restrictions: Record<string, unknown>;
      default_macros: Record<string, unknown>;
      phases: string[] | null;
      medical_review_required: boolean;
    } | null;
  } | null;
  todayCalories: number;
  recentLogsSummary: string;
  lastWeightKg: number | null;
};

const cache = new Map<string, { ctx: ClientContext | null; expires: number }>();

export async function getClientContext(authHeader: string | null): Promise<ClientContext | null> {
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return null;

  const cached = cache.get(token);
  if (cached && cached.expires > Date.now()) return cached.ctx;

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userRes } = await userClient.auth.getUser();
  const user = userRes?.user;
  if (!user) {
    cache.set(token, { ctx: null, expires: Date.now() + 60_000 });
    return null;
  }

  const admin = createClient(url, service);

  const { data: client } = await admin
    .from("clients")
    .select(
      "id,full_name,goal,allergies,dietary_preferences,health_conditions,height_cm,gender,birth_date,activity_level",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (!client) {
    cache.set(token, { ctx: null, expires: Date.now() + 60_000 });
    return null;
  }

  const [planRes, todayLogsRes, weightRes] = await Promise.all([
    admin
      .from("diet_plans")
      .select("id,title,daily_calorie_target,protein_g,carbs_g,fat_g,plan_data,phase,method_customizations,method:diet_methods(id,code,name,category,ai_prompt_template,restrictions,default_macros,phases,medical_review_required)")
      .eq("client_id", client.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("food_logs")
      .select("meal_type,description,calories,protein_g,carbs_g,fat_g,log_date")
      .eq("client_id", client.id)
      .gte("log_date", new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10))
      .order("log_date", { ascending: false })
      .limit(20),
    admin
      .from("measurements")
      .select("weight_kg")
      .eq("client_id", client.id)
      .not("weight_kg", "is", null)
      .order("measured_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = (todayLogsRes.data ?? []).filter((l) => l.log_date === today);
  const todayCalories = todayLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);

  const recentLogsSummary = (todayLogsRes.data ?? [])
    .slice(0, 8)
    .map((l) => `${l.log_date} ${l.meal_type}: ${l.description ?? "-"} (${l.calories ?? "?"} kcal)`)
    .join("; ");

  const ctx: ClientContext = {
    profile: client,
    activePlan: planRes.data,
    todayCalories,
    recentLogsSummary,
    lastWeightKg: weightRes.data?.weight_kg ?? null,
  };

  cache.set(token, { ctx, expires: Date.now() + 5 * 60_000 });
  return ctx;
}

export function buildContextPrompt(ctx: ClientContext | null): string {
  if (!ctx) {
    return `\n\nDANIŞAN BAĞLAMI: Henüz sisteme kayıtlı bir danışan profili yok. Genel bilgi ver ama "kişiselleştirilmiş plan için diyetisyeninize başvurun" şeklinde nazikçe yönlendir.`;
  }
  const p = ctx.profile;
  const plan = ctx.activePlan;
  const lines: string[] = [];
  lines.push(`Ad: ${p.full_name}`);
  if (p.goal) lines.push(`Hedef: ${p.goal}`);
  if (p.allergies?.length) lines.push(`Alerji/kaçınılan: ${p.allergies.join(", ")}`);
  if (p.dietary_preferences?.length) lines.push(`Beslenme tercihi: ${p.dietary_preferences.join(", ")}`);
  if (p.health_conditions?.length) lines.push(`Sağlık durumu: ${p.health_conditions.join(", ")}`);
  if (ctx.lastWeightKg) lines.push(`Son kilo: ${ctx.lastWeightKg} kg`);

  if (plan) {
    lines.push(
      `\nAKTİF DİYET PLANI: "${plan.title}" — Günlük hedef ${plan.daily_calorie_target ?? "?"} kcal, P${plan.protein_g ?? "?"}g / K${plan.carbs_g ?? "?"}g / Y${plan.fat_g ?? "?"}g`,
    );
    if (plan.method) {
      lines.push(`DİYET METODU: ${plan.method.name} (${plan.method.code})${plan.phase ? ` — Faz: ${plan.phase}` : ""}`);
      if (plan.method.ai_prompt_template) {
        lines.push(`METOT KURALLARI: ${plan.method.ai_prompt_template}`);
      }
      const r = plan.method.restrictions as { avoid?: string[]; limit?: string[] } | undefined;
      if (r?.avoid?.length) lines.push(`Bu metotta YASAK: ${r.avoid.join(", ")}`);
      if (r?.limit?.length) lines.push(`Bu metotta SINIRLI: ${r.limit.join(", ")}`);
      const mc = plan.method_customizations as { notes?: string } | undefined;
      if (mc?.notes) lines.push(`Diyetisyen özelleştirmesi: ${mc.notes}`);
    }
    lines.push(`Bugün şimdiye kadar tüketilen: ${ctx.todayCalories} kcal (kalan: ${(plan.daily_calorie_target ?? 0) - ctx.todayCalories} kcal)`);
  } else {
    lines.push(`\nAKTİF DİYET PLANI: YOK — danışana atanmış aktif plan bulunmuyor. Genel öneri ver, "kişiselleştirilmiş plan için diyetisyeninizle iletişime geçin" diye nazikçe yönlendir.`);
  }

  if (ctx.recentLogsSummary) lines.push(`\nSon yemek günlüğü kayıtları: ${ctx.recentLogsSummary}`);

  return `\n\nDANIŞAN BAĞLAMI (gizli, danışan bunu görmez ama sen bilmen gerekiyor):\n${lines.join("\n")}\n\nÖnerilerini bu bağlama göre özelleştir. Plan hedefini ve alerjileri MUTLAKA dikkate al.`;
}
