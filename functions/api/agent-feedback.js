import { getSession, json } from "../lib/security.js";

const SKILLS=new Set(["calculations","planning","coding","research","general"]);
async function ensureSkillColumn(db){
 const columns=await db.prepare("PRAGMA table_info(agent_feedback)").all();
 if(!(columns.results||[]).some(column=>column.name==="skill")){
  try{await db.prepare("ALTER TABLE agent_feedback ADD COLUMN skill TEXT NOT NULL DEFAULT 'general'").run();}
  catch(error){const refreshed=await db.prepare("PRAGMA table_info(agent_feedback)").all();if(!(refreshed.results||[]).some(column=>column.name==="skill"))throw error;}
 }
}
export async function onRequestPost({request,env}){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 if(!env.DB)return json({error:"The database is unavailable."},503);
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return json({error:"Invalid device identifier."},400);
 let body;try{body=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 const rating=body?.rating;
 const comment=typeof body?.comment==="string"?body.comment.trim().slice(0,1000):"";
 const skill=SKILLS.has(body?.skill)?body.skill:"general";
 if(!["helpful","needs_work"].includes(rating))return json({error:"Choose helpful or needs_work."},400);
 try{
  await ensureSkillColumn(env.DB);
  const id=crypto.randomUUID(),now=Date.now();
  await env.DB.prepare("INSERT INTO agent_feedback (id,github_login,device_id,rating,comment,created_at,skill) VALUES (?,?,?,?,?,?,?)").bind(id,session.github_login,deviceId,rating,comment,now,skill).run();
  return json({ok:true,feedbackSaved:true,lessonSaved:false,skill});
 }catch(error){console.error("[JARVIS feedback]",error?.message||error);return json({error:"Feedback could not be saved."},500);}
}
