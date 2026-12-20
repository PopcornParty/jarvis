import { getSession, json } from "../lib/security.js";
export async function onRequestGet({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const deviceId=request.headers.get("X-JARVIS-Device")||""; if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 const rows=await env.DB.prepare("SELECT id,content,created_at FROM memories WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 100").bind(s.github_login,deviceId).all();
 return json({items:rows.results||[]});
}
export async function onRequestPost({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const deviceId=request.headers.get("X-JARVIS-Device")||""; if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 const content=typeof b?.content==="string"?b.content.trim():"";
 if(!content||content.length>2000)return json({error:"Memory must be between 1 and 2000 characters."},400);
 const id=crypto.randomUUID(); await env.DB.prepare("INSERT INTO memories (id,github_login,device_id,content,created_at) VALUES (?,?,?,?,?)").bind(id,s.github_login,deviceId,content,Date.now()).run();
 return json({ok:true,id});
}
export async function onRequestDelete({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const deviceId=request.headers.get("X-JARVIS-Device")||""; if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 if(b?.all===true)await env.DB.prepare("DELETE FROM memories WHERE github_login=? AND device_id=?").bind(s.github_login,deviceId).run();
 else if(typeof b?.id==="string")await env.DB.prepare("DELETE FROM memories WHERE id=? AND github_login=? AND device_id=?").bind(b.id,s.github_login,deviceId).run();
 else return json({error:"Provide a memory id or all:true."},400);
 return json({ok:true});
}
