import { JARVIS_IDENTITY } from "../lib/identity.js";
export async function onRequestGet({env}) {
  const aiConfigured=Boolean(env.AI&&typeof env.AI.run==="function");
  const githubConfigured=Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET&&env.JARVIS_SESSION_SECRET&&env.DB);
  const memoryConfigured=Boolean(env.DB);
  return Response.json({
    status:"ok",service:"jarvis",version:"0.5.0",platform:"cloudflare-pages",aiConfigured,
    capabilities:{chat:aiConfigured,voiceInput:true,voiceOutput:true,codingAgent:githubConfigured,webResearch:true,persistentMemory:memoryConfigured},
    configuration:{githubOAuth:githubConfigured,database:memoryConfigured,searchProvider:"DuckDuckGo"},
    identityVersion:JARVIS_IDENTITY.version
  },{headers:{"Cache-Control":"no-store"}});
}
