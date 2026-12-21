import { JARVIS_IDENTITY } from "../lib/identity.js";
export async function onRequestGet({env}) {
  const githubConfigured=Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET&&env.JARVIS_SESSION_SECRET&&env.DB);
  const memoryConfigured=Boolean(env.DB);
  return Response.json({
    status:"ok",service:"jarvis",version:"0.6.0",platform:"cloudflare-pages",
    aiConfigured:false,engine:"independent-core",tokenMeteredInference:false,
    capabilities:{chat:true,calculations:true,taskPlanning:true,voiceInput:true,voiceOutput:true,codingAgent:false,webResearch:true,persistentMemory:memoryConfigured},
    configuration:{githubOAuth:githubConfigured,database:memoryConfigured,searchProvider:"DuckDuckGo",inferenceProvider:"none"},
    identityVersion:JARVIS_IDENTITY.version
  },{headers:{"Cache-Control":"no-store"}});
}
