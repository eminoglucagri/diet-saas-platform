// Lovable AI Gateway helper — Türkçe içerik üretimi için.
export async function callLovableAI(opts: {
  system: string;
  user: string;
  model?: string;
  json?: boolean;
}): Promise<string> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

  const body: Record<string, unknown> = {
    model: opts.model ?? "google/gemini-2.5-flash",
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  };
  if (opts.json) body.response_format = { type: "json_object" };

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (res.status === 429) throw new Error("AI hız limiti aşıldı, az sonra tekrar deneyin.");
  if (res.status === 402) throw new Error("AI kredisi tükendi. Lovable Cloud → Workspace → Usage.");
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`AI hatası ${res.status}: ${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

export function extractJSON<T = unknown>(text: string): T {
  // Bazen modeller ```json ... ``` ile sarar.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fence?.[1] ?? text).trim();
  return JSON.parse(raw) as T;
}
