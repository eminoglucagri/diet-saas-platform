import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { client, count = 5 } = await req.json();
    if (!client) throw new Error("Danışan bilgisi gerekli");

    const prefs = (client.dietary_preferences ?? []).join(", ") || "yok";
    const allergies = (client.allergies ?? []).join(", ") || "yok";
    const goal = client.goal ?? "genel sağlık";

    const system = `Sen Türk mutfağına hakim bir diyetisyen-şefsin. Kişiye özel, sağlıklı, kolay yapılan tarifler önerirsin. SADECE geçerli JSON döner.`;
    const user = `Aşağıdaki danışana özel ${count} tarif öner.

Hedef: ${goal}
Beslenme tercihleri: ${prefs}
Alerjiler/kaçınılacaklar: ${allergies}

JSON şeması:
{
  "recipes": [
    {
      "name": "string",
      "description": "string (1 cümle, neden bu danışana uygun)",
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
