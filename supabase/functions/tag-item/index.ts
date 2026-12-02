// Supabase Edge Function: tag-item
// Looks at a clothing photo and returns suggested tags.
// Optional — the app works without it (you just fill in tags by hand).
// Deploy: see README.md, "Optional: AI auto-tagging".

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROMPT = `You are tagging a single clothing item for a wardrobe app.
Return ONLY a JSON object with these keys:
- name: short descriptive name, e.g. "Navy oxford button-down"
- category: one of top, bottom, dress, outerwear, shoes, accessory, activewear, sleepwear, swimwear
- subcategory: e.g. polo, t-shirt, chinos, jeans, blazer, sneakers, loafers
- colors: array of 1-3 plain color names, dominant first (e.g. ["navy","white"])
- pattern: one of solid, striped, plaid, check, floral, graphic, print, other
- formality: integer 1-5 (1 lounge, 2 casual, 3 smart casual, 4 business, 5 formal)
- warmth: integer 1-5 (1 very light/summer, 5 heavy/winter)
- seasons: array from spring, summer, fall, winter
- occasions: array from work, casual, date, church, workout, formal, outdoor
No commentary, no markdown.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { image, mediaType } = await req.json();
    if (!image) throw new Error("No image provided");

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": Deno.env.get("ANTHROPIC_API_KEY") ?? "",
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 400,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType || "image/jpeg", data: image } },
            { type: "text", text: PROMPT },
          ],
        }],
      }),
    });
    if (!res.ok) throw new Error(`AI request failed (${res.status}): ${await res.text()}`);
    const data = await res.json();
    const text = data.content?.find((c: { type: string }) => c.type === "text")?.text ?? "{}";
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return new Response(JSON.stringify(json), { headers: { ...CORS, "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), {
      status: 400, headers: { ...CORS, "content-type": "application/json" },
    });
  }
});
