import {getSession,json} from "../lib/security.js";

const TYPES=new Set(["network_error","timeout","server_error","empty_reply","client_error"]);
const STAGES=new Set(["chat_request"]);
async function ensureTable(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_runtime_events (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,event_type TEXT NOT NULL,stage TEXT NOT NULL,http_status INTEGER,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_runtime_events_owner_idx ON jarvis_runtime_events(github_login,device_id,created_at)").run();
}
export async function onRequestPost({request,env}){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 if(!env.DB)return json({error:"The database is unavailable."},503);
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 let body;try{body=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 if(!TYPES.has(body?.eventType)||!STAGES.has(body?.stage))return json({error:"Unsupported runtime event."},400);
 const status=Number.isInteger(body?.httpStatus)&&body.httpStatus>=100&&body.httpStatus<=599?body.httpStatus:null;
 try{
  await ensureTable(env.DB);
  const now=Date.now();
  const recent=await env.DB.prepare("SELECT COUNT(*) AS total FROM jarvis_runtime_events WHERE github_login=? AND device_id=? AND created_at>=?").bind(session.github_login,deviceId,now-60*60*1000).first();
  if(Number(recent?.total||0)>=30)return json({error:"Runtime event limit reached. Try again later."},429);
  await env.DB.prepare("INSERT INTO jarvis_runtime_events (id,github_login,device_id,event_type,stage,http_status,created_at) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),session.github_login,deviceId,body.eventType,body.stage,status,now).run();
  return json({ok:true,recorded:true});
 }catch(error){console.error("[JARVIS runtime event]",error?.message||error);return json({error:"Runtime event could not be recorded."},503)}
}
