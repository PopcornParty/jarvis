import {getSession} from "../lib/security.js";
const response=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function onRequestGet({request,env}){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return response({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const deviceId=request.headers.get("X-JARVIS-Device")||"",id=new URL(request.url).searchParams.get("id")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId)||!/^[a-f0-9-]{16,64}$/i.test(id))return response({error:"Invalid device or progress identifier."},400);
 if(!env.DB)return response({error:"D1 database is not configured."},503);
 try{
  const row=await env.DB.prepare("SELECT payload,updated_at FROM agent_progress WHERE request_id=? AND github_login=? AND device_id=? AND expires_at>?").bind(id,session.github_login,deviceId,Date.now()).first();
  return response({progress:row?JSON.parse(row.payload):null,updated_at:row?.updated_at||null});
 }catch(e){console.error("[JARVIS progress GET]",e?.message||e);return response({error:"Progress is temporarily unavailable."},503)}
}
