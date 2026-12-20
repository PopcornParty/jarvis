const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 8000;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const { AI_BASE_URL, AI_MODEL, AI_API_KEY } = process.env;
  if (!AI_BASE_URL || !AI_MODEL || !AI_API_KEY) {
    return res.status(503).json({
      error: "AI provider not configured. Add AI_BASE_URL, AI_MODEL and AI_API_KEY as Vercel environment variables."
    });
  }

  const input = req.body?.messages;
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_MESSAGES) {
    return res.status(400).json({ error: "Provide between 1 and 20 messages." });
  }
  const messages = [];
  for (const item of input) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || item.content.length > MAX_CONTENT_LENGTH) {
      return res.status(400).json({ error: "Invalid message format." });
    }
    messages.push({ role: item.role, content: item.content });
  }

  let endpoint;
  try {
    const base = new URL(AI_BASE_URL);
    if (base.protocol !== "https:" && base.hostname !== "localhost") throw new Error("HTTPS required");
    endpoint = new URL("chat/completions", base.href.endsWith("/") ? base : base.href + "/");
  } catch {
    return res.status(500).json({ error: "AI_BASE_URL must be a valid HTTPS base URL." });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Authorization": `Bearer ${AI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_MODEL,
        messages: [
          { role: "system", content: "You are JARVIS, a precise, helpful personal AI assistant. Be honest about uncertainty and never claim to have executed actions you have not performed. For coding requests, explain your plan and provide correct, maintainable code. Do not claim repository access unless a connected tool actually performed the action." },
          ...messages
        ],
        temperature: 0.4
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(502).json({ error: "The configured AI provider returned an error. Check its model and account limits." });
    }
    const reply = data.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return res.status(502).json({ error: "The AI provider returned an empty response." });
    return res.status(200).json({ reply });
  } catch {
    return res.status(502).json({ error: "Could not reach the configured AI provider." });
  }
}
