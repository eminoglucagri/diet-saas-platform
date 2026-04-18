import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { client, daily_calories, notes, method_code, method_customizations, phase } = await req.json();
    if (!client?.full_name) throw new Error("Danışan bilgisi eksik");

    // Method bilgisini DB'den çek (varsa)
    let method: {
      code: string;
      name: string;
      category: string;
      ai_prompt_template: string | null;
      restrictions: Record<string, unknown>;
      default_macros: Record<string, unknown>;
      meal_pattern: Record<string, unknown>;
      medical_review_required: boolean;
    } | null = null;

    if (method_code) {
      const url = Deno.env.get("SUPABASE_URL")!;
      const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const admin = createClient(url, service);
      const { data } = await admin
        .from("diet_methods")
        .select("code,name,category,ai_prompt_template,restrictions,default_macros,meal_pattern,medical_review_required")
        .eq("code", method_code)
        .maybeSingle();
      method = data;
      if (!method) throw new Error(`Diyet metodu bulunamadı: ${method_code}`);
    }

    const macros = method?.default_macros as { carbs_pct?: number; protein_pct?: number; fat_pct?: number } | undefined;
    const restr = method?.restrictions as { avoid?: string[]; avoid_phase1?: string[]; limit?: string[]; encourage?: string[] } | undefined;
    const mealPattern = method?.meal_pattern as { meals_per_day?: number; snacks?: number; notes?: string } | undefined;
    const customNotes = (method_customizations as { notes?: string } | undefined)?.notes;

    const methodSection = method
      ? `\n\nDİYET METODU: ${method.name}\n${method.ai_prompt_template ?? ""}\n${
          phase ? `Aktif faz: ${phase}\n` : ""
        }${
          restr?.avoid?.length ? `YASAK YİYECEKLER: ${restr.avoid.join(", ")}\n` : ""
        }${
          phase === "Eliminasyon (2-6 hafta)" && restr?.avoid_phase1?.length
            ? `FAZ 1 EK YASAKLAR: ${restr.avoid_phase1.join(", ")}\n`
            : ""
        }${
          restr?.limit?.length ? `SINIRLI: ${restr.limit.join(", ")}\n` : ""
        }${
          restr?.encourage?.length ? `TEŞVİK EDİLEN: ${restr.encourage.join(", ")}\n` : ""
        }${
          macros
            ? `MAKRO HEDEFİ: Karb %${macros.carbs_pct}, Protein %${macros.protein_pct}, Yağ %${macros.fat_pct}\n`
            : ""
        }${
          mealPattern ? `ÖĞÜN DÜZENİ: ${mealPattern.meals_per_day ?? 3} ana + ${mealPattern.snacks ?? 2} ara öğün${mealPattern.notes ? ` (${mealPattern.notes})` : ""}\n` : ""
        }${
          customNotes ? `DİYETİSYEN ÖZELLEŞTİRMESİ: ${customNotes}\n` : ""
        }Bu kurallara KESİNLİKLE uy. Yasak yiyecekleri planda KULLANMA.`
      : "";

    const system = `Sen Türkiye'de çalışan deneyimli bir klinik diyetisyensin. ${
      method
        ? `Bilimsel ${method.name} metodunu uygulayan`
        : "Türk mutfağına uygun"
    }, mevsiminde, ulaşılabilir malzemelerle haftalık beslenme planı hazırlarsın. SADECE geçerli JSON döner; başka açıklama yazmazsın. "disclaimer" alanı eklersin.${methodSection}`;

    const user = `Aşağıdaki danışan için ${method ? `${method.name} metoduna SIKI SIKI uyumlu` : ""} haftalık beslenme planı üret.
Danışan:
- Ad: ${client.full_name}
- Cinsiyet: ${client.gender ?? "belirtilmemiş"}
- Doğum tarihi: ${client.birth_date ?? "belirtilmemiş"}
- Boy: ${client.height_cm ?? "?"} cm
- Hedef: ${client.goal ?? "genel sağlık"}
- Aktivite: ${client.activity_level ?? "orta"}
- Alerjiler: ${(client.allergies ?? []).join(", ") || "yok"}
- Sağlık durumları: ${(client.health_conditions ?? []).join(", ") || "yok"}
- Tercihler: ${(client.dietary_preferences ?? []).join(", ") || "standart"}
- Günlük kalori hedefi: ${daily_calories} kcal
- Ek notlar: ${notes || "yok"}

Şu JSON şemasında dön:
{
  "title": "string (metod adıyla başlasın)",
  "description": "string (2 cümle, metodun temel mantığı)",
  "method_code": "${method?.code ?? ""}",
  "protein_g": number,
  "carbs_g": number,
  "fat_g": number,
  "days": [
    { "day": "Pazartesi", "meals": [
      { "name": "Kahvaltı", "items": ["..."], "calories": number },
      { "name": "Ara öğün", "items": ["..."], "calories": number },
      { "name": "Öğle", "items": ["..."], "calories": number },
      { "name": "Ara öğün", "items": ["..."], "calories": number },
      { "name": "Akşam", "items": ["..."], "calories": number }
    ] }
  ],
  "tips": ["..."],
  "disclaimer": "Bu plan tıbbi tavsiye yerine geçmez."
}
7 gün üret. Türk mutfağı (mercimek çorbası, bulgur pilavı, zeytinyağlılar, yoğurt vb.) yoğun olsun ama metot kurallarını ASLA çiğneme.`;

    // Validation + retry loop
    const forbidden: string[] = [
      ...(restr?.avoid ?? []),
      ...(phase === "Eliminasyon (2-6 hafta)" ? (restr?.avoid_phase1 ?? []) : []),
    ].map((s) => s.toLowerCase().trim()).filter(Boolean);

    function validate(plan: any): { ok: boolean; issues: string[] } {
      const issues: string[] = [];
      if (!plan?.days || !Array.isArray(plan.days)) {
        issues.push("Plan günleri eksik");
        return { ok: false, issues };
      }

      // Forbidden food check
      const hits: string[] = [];
      for (const day of plan.days) {
        for (const meal of day.meals ?? []) {
          for (const item of meal.items ?? []) {
            const itemLower = String(item).toLowerCase();
            for (const f of forbidden) {
              if (itemLower.includes(f)) hits.push(`${day.day} > ${meal.name}: "${item}" (yasak: ${f})`);
            }
          }
        }
      }
      if (hits.length > 0) issues.push(`Yasak yiyecek tespit edildi (${hits.length}): ${hits.slice(0, 3).join("; ")}`);

      // Macro check (±10% tolerance on grams derived from kcal)
      if (macros && daily_calories && plan.protein_g && plan.carbs_g && plan.fat_g) {
        const targetProteinG = (daily_calories * (macros.protein_pct ?? 0) / 100) / 4;
        const targetCarbsG = (daily_calories * (macros.carbs_pct ?? 0) / 100) / 4;
        const targetFatG = (daily_calories * (macros.fat_pct ?? 0) / 100) / 9;
        const tol = 0.20; // ±20% tolerance
        const checks = [
          { name: "protein", actual: plan.protein_g, target: targetProteinG },
          { name: "karb", actual: plan.carbs_g, target: targetCarbsG },
          { name: "yağ", actual: plan.fat_g, target: targetFatG },
        ];
        for (const c of checks) {
          if (c.target > 0 && Math.abs(c.actual - c.target) / c.target > tol) {
            issues.push(`${c.name} hedef sapması: ${c.actual}g (hedef ~${Math.round(c.target)}g)`);
          }
        }
      }

      return { ok: issues.length === 0, issues };
    }

    const maxAttempts = 3;
    let plan: any = null;
    let lastIssues: string[] = [];
    let attempts = 0;

    for (let i = 0; i < maxAttempts; i++) {
      attempts++;
      const userPrompt = i === 0
        ? user
        : `${user}\n\nÖNCEKİ DENEMENDE ŞU SORUNLAR VARDI, BUNLARI DÜZELT:\n- ${lastIssues.join("\n- ")}\n\nYasak yiyecekleri planda ASLA kullanma. Makro hedeflerine ±%20 tolerans içinde uy.`;
      const text = await callLovableAI({ system, user: userPrompt, json: true });
      plan = extractJSON(text);
      const v = validate(plan);
      if (v.ok) {
        lastIssues = [];
        break;
      }
      lastIssues = v.issues;
      console.log(`[ai-diet-plan] attempt ${attempts} failed:`, v.issues);
    }

    return new Response(JSON.stringify({
      plan,
      method: method ? { code: method.code, name: method.name } : null,
      validation: { attempts, ok: lastIssues.length === 0, issues: lastIssues },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
