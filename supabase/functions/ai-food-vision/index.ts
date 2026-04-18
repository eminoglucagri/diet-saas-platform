import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { getClientContext } from "../_shared/client-context.ts";

// Yemek fotoğrafından kalori/makro tahmini + plan-bilinçli yorum.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { imageUrl, imageBase64, description } = await req.json();
    if (!imageUrl && !imageBase64) throw new Error("Görsel gerekli (imageUrl veya imageBase64).");

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    const ctx = await getClientContext(req.headers.get("Authorization"));
    const plan = ctx?.activePlan;
    const planLine = plan
      ? `\nDanışanın aktif planı: ${plan.daily_calorie_target ?? "?"} kcal/gün (P${plan.protein_g ?? "?"}g/K${plan.carbs_g ?? "?"}g/Y${plan.fat_g ?? "?"}g). Bugün şimdiye kadar ${ctx?.todayCalories ?? 0} kcal tüketmiş. Notes alanında bu öğünün plana uygunluğunu (örn. "günlük hedefin %X'ini tamamlıyor, dengelisin") değerlendir.`
      : "";
    const allergyLine = ctx?.profile.allergies?.length
      ? `\nDanışan alerjileri: ${ctx.profile.allergies.join(", ")}. Eğer fotoğrafta bu alerjenlerden biri varsa notes'ta UYAR.`
      : "";

    const imagePart = imageBase64
      ? { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } }
      : { type: "image_url", image_url: { url: imageUrl } };

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content:
            `Sen bir beslenme uzmanısın. Yemek fotoğraflarını analiz edip Türkçe porsiyon bilgisi ve makro tahmini yaparsın. SADECE geçerli JSON döner, başka hiçbir şey yazmazsın.${planLine}${allergyLine}`,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Bu fotoğraftaki yemeği analiz et${description ? ` (kullanıcı notu: ${description})` : ""}. Şu JSON şemasında cevap ver:
{
  "name": "yemeğin adı (Türkçe, kısa)",
  "portion": "tahmini porsiyon (örn: 1 tabak, 200g)",
  "calories": number (kcal),
  "protein_g": number,
  "carbs_g": number,
  "fat_g": number,
  "confidence": number (0-1 arası, ne kadar emin olduğun),
  "notes": "kısa beslenme yorumu — varsa plan hedefine göre değerlendirme + alerji uyarısı (1-2 cümle, Türkçe)"
}`,
            },
            imagePart,
          ],
        },
      ],
      response_format: { type: "json_object" },
    };

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.status === 429) throw new Error("AI hız limiti aşıldı, az sonra tekrar deneyin.");
    if (res.status === 402) throw new Error("AI kredisi tükendi.");
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`AI hatası ${res.status}: ${txt.slice(0, 200)}`);
    }
    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? "{}";
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const raw = (fence?.[1] ?? text).trim();
    const analysis = JSON.parse(raw);

    // Plan ilerleme bilgisini de döndür
    const planProgress = plan && plan.daily_calorie_target
      ? {
          target: plan.daily_calorie_target,
          consumed_today: ctx?.todayCalories ?? 0,
          this_meal: analysis.calories ?? 0,
          remaining_after: plan.daily_calorie_target - (ctx?.todayCalories ?? 0) - (analysis.calories ?? 0),
        }
      : null;

    return new Response(JSON.stringify({ analysis, planProgress }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
