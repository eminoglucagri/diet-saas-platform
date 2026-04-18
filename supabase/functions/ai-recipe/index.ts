import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { ingredients } = await req.json();
    if (!ingredients) throw new Error("Malzeme gerekli");

    const system = `Sen Türk mutfağına hakim bir diyetisyen-şefsin. Sağlıklı, kolay yapılan tarifler verirsin. SADECE geçerli JSON döner.`;
    const user = `Eldeki malzemelerle 1 sağlıklı tarif üret. Malzemeler: ${ingredients}

JSON şeması:
{
  "name": "string",
  "description": "string (1-2 cümle)",
  "servings": number,
  "prep_time_min": number,
  "cook_time_min": number,
  "ingredients": ["1 su bardağı bulgur", "..."],
  "instructions": "Adım adım hazırlanışı (numaralı)",
  "calories_per_serving": number,
  "protein_g": number,
  "carbs_g": number,
  "fat_g": number
}`;
    const text = await callLovableAI({ system, user, json: true });
    const recipe = extractJSON(text);
    return new Response(JSON.stringify({ recipe }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
