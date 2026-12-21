// OpenAI-compatible inference adapter for a separately configured provider.
// Configure JARVIS_OPENAI_BASE_URL, JARVIS_OPENAI_API_KEY and JARVIS_OPENAI_MODEL
// as encrypted Cloudflare secrets/variables. The key is never returned to clients.
export function hasExternalModel(env){
 return Boolean(typeof env?.JARVIS_OPENAI_BASE_URL==="string"&&env.JARVIS_OPENAI_BASE_URL.trim()&&typeof env?.JARVIS_OPENAI_API_KEY==="string"&&env.JARVIS_OPENAI_API_KEY.trim()&&typeof env?.JARVIS_OPENAI_MODEL==="string"&&env.JARVIS_OPENAI_MODEL.trim());
}
export function getModelProvider(env){
 if(hasExternalModel(env)){
  return {provider:"openai-compatible",AI:{async run(_model,options={}){
   let base;
   try{base=new URL(env.JARVIS_OPENAI_BASE_URL.trim());}catch{throw Error("JARVIS_EXTERNAL_MODEL_CONFIG_INVALID: Base URL is invalid.");}
   if(base.protocol!=="https:"||base.username||base.password||base.search||base.hash)throw Error("JARVIS_EXTERNAL_MODEL_CONFIG_INVALID: Base URL must be a clean HTTPS endpoint.");
   let endpoint=base.href;while(endpoint.endsWith("/"))endpoint=endpoint.slice(0,-1);endpoint+="/chat/completions";
   const response=await fetch(endpoint,{method:"POST",headers:{"Authorization":"Bearer "+env.JARVIS_OPENAI_API_KEY.trim(),"Content-Type":"application/json"},body:JSON.stringify({model:env.JARVIS_OPENAI_MODEL.trim(),messages:Array.isArray(options.messages)?options.messages:[],max_tokens:Number(options.max_tokens)||1200,temperature:Number.isFinite(options.temperature)?options.temperature:0.2,stream:false})});
   if(!response.ok){const detail=(await response.text()).slice(0,500);const error=Error("External model provider returned HTTP "+response.status+(detail?": "+detail:""));error.status=response.status;error.code=response.status===429?"EXTERNAL_MODEL_QUOTA_OR_RATE_LIMIT":undefined;throw error;}
   const data=await response.json();
   const rawContent=data?.choices?.[0]?.message?.content;
   const text=typeof rawContent==="string"?rawContent:Array.isArray(rawContent)?rawContent.map(part=>typeof part==="string"?part:part?.text||part?.content||"").join(""):"";
   if(!text.trim())throw Error("External model provider returned an empty response.");
   return {response:text.trim(),choices:data.choices};
  }}};
 }
 return env?.AI&&typeof env.AI.run==="function"?{provider:"cloudflare-workers-ai",AI:env.AI}:{provider:"none",AI:null};
}

export function isModelQuotaError(error){
 const message=String(error?.message||error||"");
 return error?.status===429||error?.code==="AI_QUOTA_EXHAUSTED"||error?.code==="EXTERNAL_MODEL_QUOTA_OR_RATE_LIMIT"||/CLOUDFLARE_AI_QUOTA_EXHAUSTED|AI_QUOTA_EXHAUSTED|EXTERNAL_MODEL_QUOTA_OR_RATE_LIMIT|HTTP 429|4006|daily free allocation|used up your daily free allocation|neurons/i.test(message);
}
