import { getSession } from "../lib/security.js";
import { runMultiAgent } from "../lib/agents.js";

export async function onRequestPost({request,env}){
 const headers={"Cache-Control":"no-store","Content-Type":"application/json"};
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return Response.json({error:"Sign in with the authorised PopcornParty GitHub account to use JARVIS."},{status:401,headers});
 if(!env.AI||typeof env.AI.run!=="function")return Response.json({error:"Cloudflare Workers AI is not connected."},{status:503,headers});
 let body;try{body=await request.json()}catch{return Response.json({error:"Request body must be valid JSON."},{status:400,headers})}
 const messages=body?.messages;
 if(!Array.isArray(messages)||messages.length<1||messages.length>8||messages.some(m=>!m||!["user","assistant"].includes(m.role)||typeof m.content!=="string"||m.content.length>6000))return Response.json({error:"Provide 1 to 8 valid messages, each no longer than 6,000 characters."},{status:400,headers});
 try{
  const result=await runMultiAgent(env,messages);
  return Response.json({reply:result.reply,mode:result.mode,plan:result.plan||null,workers:result.workers||[],assistant:"JARVIS"},{headers});
 }catch(error){console.error("[JARVIS agents]",error?.message||error);return Response.json({error:"The multi-agent system could not complete this request. Please try again."},{status:502,headers});}
}
