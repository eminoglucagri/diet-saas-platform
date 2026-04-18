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
    const baseUser = `Danışanın aktif planındaki şu öğünü değiştirmek istiyor:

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

    // Validation: yasak yiyecek + alerji ihlali kontrolü
    const forbidden: string[] = [
      ...(restr?.avoid ?? []),
      ...(plan.phase === "Eliminasyon (2-6 hafta)" ? (restr?.avoid_phase1 ?? []) : []),
    ].map((s) => s.toLowerCase().trim()).filter(Boolean);
    const allergyList = (ctx.profile.allergies ?? []).map((a) => a.toLowerCase().trim()).filter(Boolean);
    const targetCal = targetMeal.calories;

    function validate(parsed: any): { ok: boolean; issues: string[] } {
      const issues: string[] = [];
      const alt = parsed?.alternative;
      if (!alt || !Array.isArray(alt.items)) {
        issues.push("Alternatif şeması eksik");
        return { ok: false, issues };
      }
      for (const item of alt.items) {
        const il = String(item).toLowerCase();
        for (const f of forbidden) {
          if (il.includes(f)) issues.push(`Yasak yiyecek: "${item}" (${f})`);
        }
        for (const a of allergyList) {
          if (il.includes(a)) issues.push(`Alerji ihlali: "${item}" (${a})`);
        }
      }
      if (targetCal && alt.calories) {
        const dev = Math.abs(alt.calories - targetCal) / targetCal;
        if (dev > 0.15) issues.push(`Kalori sapması: ${alt.calories} kcal (hedef ~${targetCal}, ±%15 dışı)`);
      }
      return { ok: issues.length === 0, issues };
    }

    const maxAttempts = 3;
    let result: any = null;
    let lastIssues: string[] = [];
    let attempts = 0;

    for (let i = 0; i < maxAttempts; i++) {
      attempts++;
      const userPrompt = i === 0
        ? baseUser
        : `${baseUser}\n\nÖNCEKİ DENEMENDE ŞU SORUNLAR VARDI, BUNLARI DÜZELT:\n- ${lastIssues.join("\n- ")}\n\nYasak yiyecekleri ve alerjenleri ASLA önerme.`;
      const text = await callLovableAI({ system, user: userPrompt, json: true });
      result = extractJSON<{ alternative: unknown }>(text);
      const v = validate(result);
      if (v.ok) { lastIssues = []; break; }
      lastIssues = v.issues;
      console.log(`[ai-meal-swap] attempt ${attempts} failed:`, v.issues);
    }

    return new Response(
      JSON.stringify({
        ...result,
        original: targetMeal,
        plan_id: plan.id,
        day_index,
        meal_index,
        validation: { ok: lastIssues.length === 0, attempts, issues: lastIssues },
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
