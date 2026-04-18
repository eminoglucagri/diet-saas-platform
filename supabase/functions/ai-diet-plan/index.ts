import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { client, daily_calories, notes } = await req.json();
    if (!client?.full_name) throw new Error("Danışan bilgisi eksik");

    const system = `Sen Türkiye'de çalışan deneyimli bir klinik diyetisyensin. Türk mutfağına uygun, mevsiminde, ulaşılabilir malzemelerle haftalık beslenme planı hazırlarsın. SADECE geçerli JSON döner; başka açıklama yazmazsın. Tıbbi tavsiye yerine geçmediğine dair "disclaimer" alanı eklersin.`;

    const user = `Aşağıdaki danışan için haftalık beslenme planı üret.
Danışan:
- Ad: ${client.full_name}
- Cinsiyet: ${client.gender ?? "belirtilmemiş"}
- Doğum tarihi: ${client.birth_date ?? "belirtilmemiş"}
- Boy: ${client.height_cm ?? "?"} cm
- Hedef: ${client.goal ?? "genel sağlık"}
- Aktivite: ${client.activity_level ?? "orta"}
- Alerjiler: ${(client.allergies ?? []).join(", ") || "yok"}
- Tercihler: ${(client.dietary_preferences ?? []).join(", ") || "standart"}
- Günlük kalori hedefi: ${daily_calories} kcal
- Ek notlar: ${notes || "yok"}

Şu JSON şemasında dön:
{
  "title": "string",
  "description": "string",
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
7 gün üret. Türk mutfağı (mercimek çorbası, bulgur pilavı, zeytinyağlılar, yoğurt vb.) yoğun olsun.`;

    const text = await callLovableAI({ system, user, json: true });
    const plan = extractJSON(text);
    return new Response(JSON.stringify({ plan }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
