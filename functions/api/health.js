import { JARVIS_IDENTITY } from "../lib/identity.js";
import { runCoreEngine } from "../lib/core-engine.js";
import {getModelProvider} from "../lib/model-provider.js";

export async function onRequestGet({env}) {
  let database="unavailable", databaseError=null;
  if(env.DB){
    try{
      await env.DB.prepare("SELECT 1 AS ok").first();
      database="reachable";
    }catch(error){
      database="error";
      databaseError=String(error?.message||"D1 query failed").slice(0,160);
    }
  }
  const probes=[
    {id:"greeting",input:"Hello",intent:"greeting"},
    {id:"arithmetic",input:"What is 17 + 25?",intent:"calculation",contains:"42"},
    {id:"division-zero",input:"What is 10 / 0?",intent:"calculation",contains:"Division by zero"}
  ].map(probe=>{
    try{
      const result=runCoreEngine(probe.input);
      return {id:probe.id,passed:result.intent===probe.intent&&(!probe.contains||result.reply.toLowerCase().includes(probe.contains.toLowerCase()))};
    }catch{return {id:probe.id,passed:false};}
  });
  const coreReady=probes.every(probe=>probe.passed);
  const modelProvider=getModelProvider(env);
  const databaseReady=database==="reachable";
  const status=coreReady&&databaseReady?"ok":"degraded";
  return Response.json({
    status,service:"jarvis",version:"0.6.0",platform:"cloudflare-pages",
    aiConfigured:Boolean(modelProvider.AI),engine:modelProvider.AI?"language-model-plus-independent-core":"independent-core",tokenMeteredInference:modelProvider.provider==="cloudflare-workers-ai",
    capabilities:{chat:true,calculations:true,taskPlanning:true,voiceInput:false,voiceOutput:false,codingAgent:Boolean(modelProvider.AI),webResearch:false,persistentMemory:databaseReady},
    configuration:{githubOAuth:Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET&&env.JARVIS_SESSION_SECRET&&env.DB),database:databaseReady,searchProvider:"none",inferenceProvider:modelProvider.provider},
    diagnostics:{database,databaseError,coreReady,coreProbes:probes,checkedAt:Date.now()},
    identityVersion:JARVIS_IDENTITY.version
  },{status:status==="ok"?200:503,headers:{"Cache-Control":"no-store"}});
}
