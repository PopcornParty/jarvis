import { getSession, json } from "../lib/security.js";

export async function onRequestPost({request,env}){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 if(!env.DB)return json({error:"The database is unavailable."},503);
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 let body;try{body=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 const rating=body?.rating;
 const comment=typeof body?.comment==="string"?body.comment.trim().slice(0,1000):"";
 if(!["helpful","needs_work"].includes(rating))return json({error:"Choose helpful or needs_work."},400);
 const id=crypto.randomUUID(),now=Date.now();
 await env.DB.prepare("INSERT INTO agent_feedback (id,github_login,device_id,rating,comment,created_at) VALUES (?,?,?,?,?,?)").bind(id,session.github_login,deviceId,rating,comment,now).run();
 let lessonSaved=false;
 if(rating==="needs_work"&&comment.length>=8){
  const lessonId=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO agent_lessons (id,github_login,device_id,lesson,created_at) VALUES (?,?,?,?,?)").bind(lessonId,session.github_login,deviceId,comment,now).run();
  await env.DB.prepare("DELETE FROM agent_lessons WHERE id IN (SELECT id FROM agent_lessons WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT -1 OFFSET 30)").bind(session.github_login,deviceId).run();
  lessonSaved=true;
 }
 return json({ok:true,lessonSaved});
}
