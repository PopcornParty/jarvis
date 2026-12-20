export default function handler(_req, res) {
  const aiConfigured = Boolean(process.env.AI_BASE_URL && process.env.AI_MODEL && process.env.AI_API_KEY);
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    status: "ok",
    service: "jarvis",
    version: "0.1.0",
    aiConfigured,
    capabilities: { chat: aiConfigured, codingAgent: false, persistentMemory: false }
  });
}
