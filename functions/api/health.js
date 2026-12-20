import { JARVIS_IDENTITY } from "../lib/identity.js";
import { SKILLS } from "../lib/skills.js";
export async function onRequestGet({ env }) {
  const aiConfigured = Boolean(env.AI && typeof env.AI.run === "function");
  return Response.json({
    status: "ok", service: "jarvis", version: JARVIS_IDENTITY.version, platform: "cloudflare-pages", aiConfigured,
    capabilities: {
      chat: aiConfigured,
      voiceInput: true,
      voiceOutput: true,
      codingAgent: false,
      webResearch: false,
      persistentMemory: false
    },
    skills: Object.fromEntries(SKILLS.map(skill => [skill.id, skill.available]))
  }, { headers: { "Cache-Control": "no-store" } });
}
