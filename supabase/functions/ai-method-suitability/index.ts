import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

// Danışan profili + metod listesi alır → her metod için uygunluk skoru ve gerekçe döner.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { client_id } = await req.json();
    if (!client_id) throw new Error("client_id gerekli");

    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, service);

    const [{ data: client }, { data: methods }] = await Promise.all([
      admin
        .from("clients")
        .select("full_name,goal,allergies,health_conditions,dietary_preferences,gender,birth_date,medications")
        .eq("id", client_id)
        .maybeSingle(),
      admin
        .from("diet_methods")
        .select("code,name,short_description,category,contraindications,medical_review_required")
        .eq("is_active", true)
        .order("display_order"),
    ]);

    if (!client) throw new Error("Danışan bulunamadı");
    if (!methods?.length) throw new Error("Diyet metodu kataloğu boş");

    const system = `Sen klinik diyetisyensin. Bir danışan profili ve diyet metodu listesi alıyorsun. Her metot için 0-100 arası uygunluk skoru, kontrendikasyon uyarıları ve 1 cümlelik gerekçe verirsin. SADECE JSON döner.`;

    const user = `DANIŞAN:
- Ad: ${client.full_name}
- Cinsiyet: ${client.gender ?? "?"}
- Doğum: ${client.birth_date ?? "?"}
- Hedef: ${client.goal ?? "genel sağlık"}
- Sağlık durumları: ${(client.health_conditions ?? []).join(", ") || "yok"}
- Alerjiler: ${(client.allergies ?? []).join(", ") || "yok"}
- Tercihler: ${(client.dietary_preferences ?? []).join(", ") || "standart"}
- İlaçlar: ${client.medications ?? "yok"}

METOTLAR:
${methods.map((m) => `- ${m.code}: ${m.name} — ${m.short_description ?? ""} [${m.category}] Kontrendikasyon: ${(m.contraindications ?? []).join(", ") || "yok"}`).join("\n")}

Her metot için değerlendir:
- score: 0-100 (yüksek = bu danışana uygun)
- warnings: kontrendikasyon varsa string dizisi (yoksa [])
- reason: 1 cümle gerekçe

JSON şeması:
{
  "evaluations": [
    { "code": "akdeniz", "score": 95, "warnings": [], "reason": "Kardiyovasküler hedefe uygun..." },
    ...
  ],
  "top_recommendation": "akdeniz"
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
