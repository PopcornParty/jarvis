export async function onRequestGet({ env }) {
  return Response.json({
    status: "ok",
    service: "jarvis",
    version: "0.2.0",
    platform: "cloudflare-pages",
    aiConfigured: Boolean(env.AI && typeof env.AI.run === "function"),
    capabilities: {
      chat: Boolean(env.AI && typeof env.AI.run === "function"),
      codingAgent: false,
      persistentMemory: false
    }
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
