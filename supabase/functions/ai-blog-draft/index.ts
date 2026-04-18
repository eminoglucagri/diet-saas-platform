import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { callLovableAI, extractJSON } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { title, category } = await req.json();
    if (!title) throw new Error("Başlık gerekli");

    const system = `Sen Türkçe yazan, beslenme alanında uzman bir SEO content writer'sın. Sağlık reklam mevzuatına uyarsın: "garanti", "kesin sonuç", "mucizevi", "tedavi eder" gibi ifadeleri ASLA kullanmazsın. Bilimsel, dengeli, okur dostu yazarsın. SADECE geçerli JSON döner.`;
    const user = `Başlık: "${title}"${category ? `, Kategori: ${category}` : ""}

700-1000 kelimelik markdown blog yazısı üret.

JSON şeması:
{
  "content": "## Giriş\\n\\n... markdown içerik (H2/H3 başlıklar, listeler, vurgu)",
  "excerpt": "1-2 cümlelik özet (160 karakter altı)",
  "meta_description": "SEO meta description (155 karakter altı)"
}`;
    const text = await callLovableAI({ system, user, json: true });
    const out = extractJSON<{ content: string; excerpt: string; meta_description: string }>(text);
    return new Response(JSON.stringify(out), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
