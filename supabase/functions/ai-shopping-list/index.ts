import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";
import { getClientContext } from "../_shared/client-context.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { plan_data: bodyPlanData } = await req.json().catch(() => ({}));

    // Plan: önce body'den (admin tarafı), yoksa danışanın aktif planından
    let plan_data = bodyPlanData;
    let methodInfo: { name: string; avoid?: string[] } | null = null;
    if (!plan_data) {
      const ctx = await getClientContext(req.headers.get("Authorization"));
      plan_data = ctx?.activePlan?.plan_data;
      const m = ctx?.activePlan?.method;
      if (m) {
        const r = m.restrictions as { avoid?: string[] } | undefined;
        methodInfo = { name: m.name, avoid: r?.avoid };
      }
    }
    if (!plan_data) throw new Error("Plan verisi gerekli — aktif diyet planınız yok gibi görünüyor.");

    const methodLine = methodInfo
      ? `\n\nDİYET METODU: ${methodInfo.name}.${methodInfo.avoid?.length ? ` Bu malzemeleri listeye ASLA EKLEME: ${methodInfo.avoid.join(", ")}.` : ""}`
      : "";

    const system = `Sen bir Türk diyetisyen asistanısın. Haftalık diyet planından, market alışveriş listesi çıkarırsın. Türkçe kategorilere ayır, miktarları topla. SADECE JSON döner.${methodLine}`;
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
