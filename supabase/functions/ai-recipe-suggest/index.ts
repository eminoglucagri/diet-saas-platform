import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";
import { getClientContext } from "../_shared/client-context.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { client: clientFromBody, count = 5 } = await req.json().catch(() => ({}));

    // Önce JWT'den danışan bağlamı çek; yoksa body'den geleni kullan (admin tarafı çağrısı).
    const ctx = await getClientContext(req.headers.get("Authorization"));
    const c = ctx?.profile ?? clientFromBody;
    if (!c) throw new Error("Danışan bilgisi gerekli");

    const prefs = (c.dietary_preferences ?? []).join(", ") || "yok";
    const allergies = (c.allergies ?? []).join(", ") || "yok";
    const goal = c.goal ?? "genel sağlık";
    const plan = ctx?.activePlan;

    const method = plan?.method;
    const restr = method?.restrictions as { avoid?: string[]; avoid_phase1?: string[]; limit?: string[] } | undefined;

    const planLine = plan
      ? `\nAKTİF PLAN: ${plan.daily_calorie_target ?? "?"} kcal/gün, P${plan.protein_g ?? "?"}g/K${plan.carbs_g ?? "?"}g/Y${plan.fat_g ?? "?"}g. Önerilen tariflerin makro dağılımı bu plana uyumlu olsun.`
      : "";

    const methodLine = method
      ? `\nDİYET METODU: ${method.name}${plan?.phase ? ` — ${plan.phase}` : ""}\n${method.ai_prompt_template ?? ""}\n${
          restr?.avoid?.length ? `YASAK MALZEMELER: ${restr.avoid.join(", ")} — bu malzemeleri tariflere ASLA koyma.\n` : ""
        }${
          plan?.phase === "Eliminasyon (2-6 hafta)" && restr?.avoid_phase1?.length
            ? `FAZ 1 EK YASAK: ${restr.avoid_phase1.join(", ")}\n`
            : ""
        }${restr?.limit?.length ? `SINIRLI: ${restr.limit.join(", ")}\n` : ""}`
      : "";

    const system = `Sen Türk mutfağına hakim bir diyetisyen-şefsin. Kişiye özel, sağlıklı, kolay yapılan tarifler önerirsin. Alerjilere ve diyet metoduna KESİNLİKLE uy. SADECE geçerli JSON döner.${methodLine}`;
    const user = `Aşağıdaki danışana özel ${count} tarif öner.

Hedef: ${goal}
Beslenme tercihleri: ${prefs}
Alerjiler/kaçınılacaklar: ${allergies}${planLine}${method ? `\nUygulanan metot: ${method.name}` : ""}

JSON şeması:
{
  "recipes": [
    {
      "name": "string",
      "description": "string (1 cümle, neden bu danışana uygun — plan/hedef referansıyla)",
      "category": "kahvaltı|öğle|akşam|atıştırmalık",
      "servings": number,
      "prep_time_min": number,
      "cook_time_min": number,
      "ingredients": ["1 su bardağı bulgur", "..."],
      "instructions": "Adım adım numaralı hazırlanış",
      "calories_per_serving": number,
      "protein_g": number,
      "carbs_g": number,
      "fat_g": number,
      "tags": ["yüksek-protein", "düşük-karb", ...]
    }
  ]
}`;

    const text = await callLovableAI({ system, user, json: true });
    const data = extractJSON<{ recipes: unknown[] }>(text);
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
