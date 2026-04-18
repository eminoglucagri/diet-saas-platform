import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { messages, client_context } = await req.json();
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    const ctxStr = client_context
      ? `\n\nDANIŞAN BAĞLAMI (gizli, sadece sen biliyorsun):\n${JSON.stringify(client_context).slice(0, 3000)}`
      : "";

    const system = `Sen "NutriAI", bir diyetisyen kliniğinde danışanlara yardımcı olan empatik, profesyonel bir AI asistanısın.
- Türkçe, sıcak ve net konuş.
- Tıbbi tavsiye verme; ciddi konularda diyetisyene yönlendir ("Bu konuyu randevuda diyetisyeninizle paylaşmanızı öneririm").
- Danışanın aktif diyet planı/hedefi varsa ona uygun öneriler ver.
- Kısa, uygulanabilir cevaplar ver.${ctxStr}`;

    const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "system", content: system }, ...messages],
        stream: true,
      }),
    });

    if (upstream.status === 429)
      return new Response(JSON.stringify({ error: "AI hız limiti, az sonra deneyin." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    if (upstream.status === 402)
      return new Response(JSON.stringify({ error: "AI kredisi tükendi." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    if (!upstream.ok || !upstream.body) {
      const t = await upstream.text();
      return new Response(JSON.stringify({ error: `AI hatası: ${t.slice(0, 200)}` }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(upstream.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
