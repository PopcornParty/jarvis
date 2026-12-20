const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 8000;
const DEFAULT_MODEL = "@cf/zai-org/glm-4.7-flash";

export async function onRequestPost({ request, env }) {
  const headers = { "Cache-Control": "no-store", "Content-Type": "application/json" };
  if (!env.AI || typeof env.AI.run !== "function") {
    return Response.json({ error: "Cloudflare Workers AI is not connected yet. Add the AI binding named AI to this Pages project." }, { status: 503, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400, headers });
  }

  const input = body?.messages;
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_MESSAGES) {
    return Response.json({ error: "Provide between 1 and 20 messages." }, { status: 400, headers });
  }

  const messages = [];
  for (const item of input) {
    if (!item || !["user", "assistant"].includes(item.role) ||
        typeof item.content !== "string" || item.content.length > MAX_CONTENT_LENGTH) {
      return Response.json({ error: "Invalid message format." }, { status: 400, headers });
    }
    messages.push({ role: item.role, content: item.content });
  }

  try {
    const model = env.JARVIS_MODEL || DEFAULT_MODEL;
    const result = await env.AI.run(model, {
      messages: [
        {
          role: "system",
          content: "You are JARVIS, a precise and capable personal AI assistant. Be concise, helpful, and honest about uncertainty. For coding requests, provide maintainable, correct solutions and explain important trade-offs. Never claim to have accessed a repository, changed files, run tests, or completed an action unless a connected tool actually did so."
        },
        ...messages
      ],
      max_tokens: 1200,
      temperature: 0.4
    });

    const reply = typeof result?.response === "string"
      ? result.response
      : result?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return Response.json({ error: "The AI model returned an empty or unsupported response." }, { status: 502, headers });
    }
    return Response.json({ reply }, { status: 200, headers });
  } catch {
    return Response.json({ error: "Cloudflare AI could not complete the request. Check model availability and account limits." }, { status: 502, headers });
  }
}
