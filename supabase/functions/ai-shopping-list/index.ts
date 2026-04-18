import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { plan_data } = await req.json();
    if (!plan_data) throw new Error("Plan verisi gerekli");

    const system = `Sen bir Türk diyetisyen asistanısın. Haftalık diyet planından, market alışveriş listesi çıkarırsın. Türkçe kategorilere ayır, miktarları topla. SADECE JSON döner.`;
    const user = `Aşağıdaki haftalık diyet planını analiz et ve birleştirilmiş alışveriş listesi üret. Aynı malzemenin miktarlarını topla.

Plan: ${JSON.stringify(plan_data).slice(0, 8000)}

JSON şeması:
{
  "categories": [
    {
      "name": "Sebze & Meyve | Et & Tavuk | Süt Ürünleri | Tahıl & Bakliyat | Kuruyemiş & Tohum | Diğer",
      "items": [
        { "name": "Domates", "quantity": "1 kg" },
        ...
      ]
    }
  ]
}`;

    const text = await callLovableAI({ system, user, json: true });
    const data = extractJSON(text);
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
