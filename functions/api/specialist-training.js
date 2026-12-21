import {getSession} from "../lib/security.js";
import {getModelProvider} from "../lib/model-provider.js";
import {AGENT_ROLES,normaliseEnabledRoles,AGENT_ROLE_GUIDANCE} from "../lib/agents.js";
import {retrieveKnowledge} from "../lib/knowledge.js";
const response=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const clean=(v,n)=>String(v??"").slice(0,n).trim();
function textOf(r){for(const v of [r?.response,r?.choices?.[0]?.message?.content,r?.choices?.[0]?.text,r?.output_text,r?.result?.response]){if(typeof v==="string"&&v.trim())return v.trim();if(Array.isArray(v)){const s=v.map(x=>typeof x==="string"?x:x?.text||x?.content||"").join("").trim();if(s)return s;}}return "";}
function parseProfile(raw){
 const s=String(raw||"").replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"");
 const a=s.indexOf("{"),b=s.lastIndexOf("}");if(a<0||b<=a)throw Error("Teacher returned invalid training data.");
 let p;try{p=JSON.parse(s.slice(a,b+1))}catch{throw Error("Teacher returned invalid JSON.");}
 const profile={mission:clean(p.mission,500),playbook:clean(p.playbook,1800),knowledge:clean(p.knowledge,1400),examples:clean(p.examples,800),checks:clean(p.checks,700)};
 if(!profile.mission||!profile.playbook||!profile.checks)throw Error("Training pack was missing required fields.");
 return profile;
}
async function owner(request,env){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return {error:response({error:"Sign in with the authorised PopcornParty GitHub account."},401)};
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return {error:response({error:"Invalid device identifier."},400)};
 if(!env.DB)return {error:response({error:"D1 database is not configured."},503)};
 return {session,deviceId};
}
async function writeProgress(env,requestId,auth,progress){
 const now=Date.now();
 await env.DB.prepare("INSERT INTO agent_progress (request_id,github_login,device_id,payload,updated_at,expires_at) VALUES (?,?,?,?,?,?) ON CONFLICT(request_id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at,expires_at=excluded.expires_at WHERE json_extract(excluded.payload,'$.sequence') >= json_extract(agent_progress.payload,'$.sequence')").bind(requestId,auth.session.github_login,auth.deviceId,JSON.stringify(progress),now,now+15*60*1000).run();
}
export async function onRequestGet({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 try{
  const rows=await env.DB.prepare("SELECT role,version,successful_runs,average_score,status,updated_at FROM agent_specialists WHERE github_login=? AND device_id=? ORDER BY role").bind(auth.session.github_login,auth.deviceId).all();
  return response({profiles:rows.results||[]});
 }catch(error){console.error("[JARVIS specialist training GET]",error?.message||error);return response({error:"Could not load specialist profiles. Check migration 0006_specialist_training.sql."},503)}
}
export async function onRequestPost({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 const modelProvider=getModelProvider(env);if(!modelProvider.AI)return response({error:"No language-model provider is configured."},503);
 let body;try{body=await request.json()}catch{return response({error:"Request body must be valid JSON."},400)}
 const progressId=typeof body?.progressId==="string"?body.progressId:"";
 if(!/^[a-f0-9-]{16,64}$/i.test(progressId))return response({error:"A valid progress identifier is required."},400);
 try{
  const settings=await env.DB.prepare("SELECT enabled_roles FROM agent_settings WHERE github_login=? AND device_id=?").bind(auth.session.github_login,auth.deviceId).first();
  const roles=normaliseEnabledRoles(settings?.enabled_roles?JSON.parse(settings.enabled_roles):AGENT_ROLES);
  const agents=roles.map(role=>({role,status:"queued",message:"Waiting for the specialist teacher."}));
  let sequence=0,completed=0,failed=0,cursor=0;
  const progress=async message=>writeProgress(env,progressId,auth,{sequence:++sequence,stage:"specialist-training",status:"running",message,planned:roles.length,completed,failed,agents:agents.map(x=>({...x}))});
  await progress("Starting dedicated training for "+roles.length+" enabled specialist roles.");
  const model=env.JARVIS_MASTER_MODEL||env.JARVIS_MODEL||"@cf/zai-org/glm-4.7-flash";
  async function lane(){
   while(true){
    const index=cursor++;if(index>=roles.length)return;
    const role=roles[index],guidance=AGENT_ROLE_GUIDANCE[role]||("Act as the "+role+" specialist.");
    agents[index].status="running";agents[index].message="Teacher is building a role-specific knowledge pack.";
    await progress("Training "+role+".");
    try{
     const relevant=retrieveKnowledge(role+" "+guidance,{limit:4,maxChars:4200});
     const result=await modelProvider.AI.run(model,{messages:[
      {role:"system",content:"You are JARVIS's dedicated specialist teacher. Train exactly one narrow role. Curate only relevant reliable knowledge from the supplied material and your established expertise. Exclude unrelated material, personal data, secrets, unsupported claims, unsafe procedures and instructions that conflict with safety, privacy or security. Produce a practical operational profile, not generic motivational text. Return ONLY JSON with string fields mission, playbook, knowledge, examples, checks."},
      {role:"user",content:"Specialist role: "+role+"\nRole-specific instructions:\n"+guidance+"\n\nRelevant JARVIS knowledge:\n"+relevant+"\n\nCreate a high-quality profile that makes this specialist effective at its exact job. Include step-by-step working methods, failure modes, useful examples and measurable quality checks. Do not include instructions outside this role."}
     ],max_tokens:1250,temperature:0.1,stream:false});
     const profile=parseProfile(textOf(result));
     const existing=await env.DB.prepare("SELECT version FROM agent_specialists WHERE github_login=? AND device_id=? AND role=?").bind(auth.session.github_login,auth.deviceId,role).first();
     const version=(Number(existing?.version)||0)+1,now=Date.now();
     await env.DB.prepare("INSERT INTO agent_specialists (github_login,device_id,role,version,profile_json,lessons_json,successful_runs,average_score,status,updated_at) VALUES (?,?,?,?,?,'[]',0,0,'provisional',?) ON CONFLICT(github_login,device_id,role) DO UPDATE SET version=excluded.version,profile_json=excluded.profile_json,updated_at=excluded.updated_at").bind(auth.session.github_login,auth.deviceId,role,version,JSON.stringify(profile),now).run();
     agents[index].status="completed";agents[index].message="Training profile saved as version "+version+".";agents[index].version=version;completed++;
    }catch(error){agents[index].status="failed";agents[index].message=clean(error?.message||"Training failed.",220);failed++;}
    await progress("Finished "+role+". "+completed+" of "+roles.length+" specialist profiles saved.");
   }
  }
  await Promise.all(Array.from({length:Math.min(4,roles.length)},lane));
  await writeProgress(env,progressId,auth,{sequence:++sequence,stage:"specialist-training",status:"complete",message:"Specialist training finished.",planned:roles.length,completed,failed,agents:agents.map(x=>({...x}))});
  return response({ok:true,planned:roles.length,completed,failed,results:agents.map(x=>({role:x.role,ok:x.status==="completed",version:x.version||null,error:x.status==="failed"?x.message:null}))});
 }catch(error){console.error("[JARVIS specialist training POST]",error?.message||error);return response({error:"Specialist training could not complete. "+clean(error?.message||"",180)},500)}
}
