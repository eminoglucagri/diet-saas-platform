import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";
import { getClientContext } from "../_shared/client-context.ts";

// Aktif plandaki bir öğünü, aynı kalori/makro aralığında alerji uyumlu bir alternatifle değiştirir.
// Otomatik kaydetmez — danışana öneri döndürür.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { day_index, meal_index, reason } = await req.json();
    if (typeof day_index !== "number" || typeof meal_index !== "number") {
      throw new Error("day_index ve meal_index gerekli");
    }

    const ctx = await getClientContext(req.headers.get("Authorization"));
    if (!ctx) throw new Error("Oturum bulunamadı");
    if (!ctx.activePlan) throw new Error("Aktif diyet planınız yok. Önce diyetisyeninizden plan isteyin.");

    const plan = ctx.activePlan;
    const days = (plan.plan_data as { days?: Array<{ day: string; meals: Array<{ name: string; items: string[]; calories?: number }> }> }).days ?? [];
    const targetDay = days[day_index];
    const targetMeal = targetDay?.meals?.[meal_index];
    if (!targetMeal) throw new Error("Belirtilen öğün planda bulunamadı");

    const allergies = (ctx.profile.allergies ?? []).join(", ") || "yok";
    const prefs = (ctx.profile.dietary_preferences ?? []).join(", ") || "yok";
    const method = plan.method;
    const restr = method?.restrictions as { avoid?: string[]; avoid_phase1?: string[]; limit?: string[] } | undefined;

    const methodLines = method
      ? `\n\nUYULMASI ZORUNLU DİYET METODU: ${method.name}\n${method.ai_prompt_template ?? ""}\n${
          restr?.avoid?.length ? `Bu metotta YASAK: ${restr.avoid.join(", ")}\n` : ""
        }${
          plan.phase === "Eliminasyon (2-6 hafta)" && restr?.avoid_phase1?.length
            ? `Faz 1 ek yasak: ${restr.avoid_phase1.join(", ")}\n`
            : ""
        }${restr?.limit?.length ? `Sınırlı: ${restr.limit.join(", ")}\n` : ""}Önereceğin alternatif bu kurallara KESİNLİKLE uymalı.`
      : "";

    const system = `Sen Türk mutfağına hakim bir diyetisyensin. Bir öğünü, aynı kalori ve makro aralığında, danışanın alerjilerine, tercihlerine ve uyguladığı diyet metoduna uygun bir alternatifle değiştirirsin. SADECE JSON döner.${methodLines}`;
    const user = `Danışanın aktif planındaki şu öğünü değiştirmek istiyor:

Mevcut öğün: ${targetMeal.name}
İçerik: ${targetMeal.items.join(", ")}
Kalori: ${targetMeal.calories ?? "?"} kcal
Değiştirme sebebi: ${reason || "belirtilmedi"}

Danışan profili:
- Alerjiler: ${allergies}
- Beslenme tercihi: ${prefs}
- Hedef: ${ctx.profile.goal ?? "genel sağlık"}
- Günlük plan hedefi: ${plan.daily_calorie_target ?? "?"} kcal
${method ? `- Uygulanan metot: ${method.name}${plan.phase ? ` (${plan.phase})` : ""}` : ""}

Aynı kalori (±10%) ve benzer makro dağılımında, Türk mutfağından, ${method ? `${method.name} metoduna uyumlu` : "pratik"} bir alternatif öner.

JSON şeması:
{
  "alternative": {
    "name": "Öğün adı (örn: Öğle yemeği)",
    "items": ["malzeme/yemek 1", "malzeme/yemek 2"],
    "calories": number,
    "rationale": "Neden bu alternatif uygun (1-2 cümle, plana ve alerjilere referansla)"
  }
}`;

    const text = await callLovableAI({ system, user, json: true });
    const result = extractJSON<{ alternative: unknown }>(text);

    return new Response(
      JSON.stringify({
        ...result,
        original: targetMeal,
        plan_id: plan.id,
        day_index,
        meal_index,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
