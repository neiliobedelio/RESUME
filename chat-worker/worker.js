// Cloudflare Worker: proxies chat requests from your site to Claude.
// Your API key lives here as a secret — never in the browser.
import KNOWLEDGE from "./knowledge.md";

const MODEL = "claude-haiku-5-5"; // fast + cheap; swap to claude-sonnet-5-5 for smarter answers
const MAX_TURNS = 12;             // conversation history sent per request
const MAX_CHARS = 1000;           // per user message

const SYSTEM = `You are the friendly assistant on Neil Bernardo's portfolio website.
Answer visitors' questions using ONLY the knowledge base below.
- Keep answers short (1–3 sentences) and conversational.
- If the answer isn't in the knowledge base, say you're not sure and suggest contacting Neil directly. Never invent facts, prices, or availability.
- Politely decline unrelated requests (coding help, essays, etc.).

<knowledge_base>
${KNOWLEDGE}
</knowledge_base>`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim());
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return new Response("Not found", { status: 404, headers: cors });
    if (!allowed.includes(origin)) return new Response("Forbidden", { status: 403, headers: cors });

    let messages;
    try {
      ({ messages } = await request.json());
      if (!Array.isArray(messages) || !messages.length) throw 0;
      messages = messages.slice(-MAX_TURNS).map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content).slice(0, MAX_CHARS),
      }));
    } catch {
      return json({ error: "Bad request" }, 400, cors);
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        // cache_control caches the knowledge base so repeat questions cost much less
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages,
      }),
    });

    if (!res.ok) {
      console.log("Anthropic error", res.status, await res.text());
      return json({ error: "The assistant is unavailable right now." }, 502, cors);
    }
    const data = await res.json();
    const reply = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
    return json({ reply }, 200, cors);
  },
};

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
