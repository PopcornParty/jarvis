import {getSession} from "../lib/security.js";
import {AGENT_ROLES,normaliseEnabledRoles} from "../lib/agents.js";
const REQUIRED=["critic","security-reviewer","test-engineer"];
const response=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function auth(request,env){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return {error:response({error:"Sign in with the authorised PopcornParty GitHub account."},401)};
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return {error:response({error:"Invalid device identifier."},400)};
 if(!env.DB)return {error:response({error:"D1 database is not configured."},503)};
 return {session,deviceId};
}
export async function onRequestGet({request,env}){
 const a=await auth(request,env);if(a.error)return a.error;
 try{
  const row=await env.DB.prepare("SELECT enabled_roles,updated_at FROM agent_settings WHERE github_login=? AND device_id=?").bind(a.session.github_login,a.deviceId).first();
  const enabled=normaliseEnabledRoles(row?.enabled_roles?JSON.parse(row.enabled_roles):AGENT_ROLES);
  return response({roles:AGENT_ROLES,enabled,required:REQUIRED,updated_at:row?.updated_at||null});
 }catch(e){console.error("[JARVIS agent settings GET]",e?.message||e);return response({error:"Could not load agent settings. Apply migration 0005_agent_controls.sql."},503)}
}
export async function onRequestPost({request,env}){
 const a=await auth(request,env);if(a.error)return a.error;
 let body;try{body=await request.json()}catch{return response({error:"Request body must be valid JSON."},400)}
 if(!Array.isArray(body?.enabled)||body.enabled.length>AGENT_ROLES.length||body.enabled.some(x=>!AGENT_ROLES.includes(x)))return response({error:"Choose valid specialist roles."},400);
 const enabled=normaliseEnabledRoles(body.enabled),now=Date.now();
 try{
  await env.DB.prepare("INSERT INTO agent_settings (github_login,device_id,enabled_roles,updated_at) VALUES (?,?,?,?) ON CONFLICT(github_login,device_id) DO UPDATE SET enabled_roles=excluded.enabled_roles,updated_at=excluded.updated_at").bind(a.session.github_login,a.deviceId,JSON.stringify(enabled),now).run();
  return response({ok:true,enabled,required:REQUIRED,updated_at:now});
 }catch(e){console.error("[JARVIS agent settings POST]",e?.message||e);return response({error:"Could not save agent settings. Apply migration 0005_agent_controls.sql."},503)}
}
