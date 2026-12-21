import { getSession } from "../lib/security.js";

const MAX_LESSON=1200,MAX_LESSONS=30;
function validDevice(value){return typeof value==="string"&&/^[a-f0-9-]{16,64}$/i.test(value)}
function response(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}})}
async function owner(request,env){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return {error:response({error:"Sign in with the authorised PopcornParty GitHub account."},401)};
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!validDevice(deviceId))return {error:response({error:"Invalid device identifier. Refresh the page and try again."},400)};
 if(!env.DB)return {error:response({error:"The D1 database is not configured."},503)};
 return {session,deviceId};
}
export async function onRequestGet({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 try{
  const result=await env.DB.prepare("SELECT id,lesson,created_at FROM agent_lessons WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 30").bind(auth.session.github_login,auth.deviceId).all();
  return response({items:result.results||[],limit:MAX_LESSONS});
 }catch(error){console.error("[JARVIS lessons GET]",error?.message||error);return response({error:"Could not load saved lessons. Apply migrations/0004_agent_learning.sql."},503)}
}
export async function onRequestPost({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 let body;try{body=await request.json()}catch{return response({error:"Request body must be valid JSON."},400)}
 const lesson=typeof body?.lesson==="string"?body.lesson.trim():"";
 if(lesson.length<8||lesson.length>MAX_LESSON)return response({error:"A lesson must be between 8 and 1,200 characters."},400);
 try{
  const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM agent_lessons WHERE github_login=? AND device_id=?").bind(auth.session.github_login,auth.deviceId).first();
  if(Number(count?.total||0)>=MAX_LESSONS)return response({error:"This device has reached the 30-lesson limit. Delete an old lesson first."},409);
  const id=crypto.randomUUID(),created_at=Date.now();
  await env.DB.prepare("INSERT INTO agent_lessons (id,github_login,device_id,lesson,created_at) VALUES (?,?,?,?,?)").bind(id,auth.session.github_login,auth.deviceId,lesson,created_at).run();
  return response({ok:true,item:{id,lesson,created_at}},201);
 }catch(error){console.error("[JARVIS lessons POST]",error?.message||error);return response({error:"Could not save the lesson. Check that migration 0004 has been applied."},503)}
}
export async function onRequestDelete({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 let body;try{body=await request.json()}catch{return response({error:"Request body must be valid JSON."},400)}
 try{
  if(body?.all===true){await env.DB.prepare("DELETE FROM agent_lessons WHERE github_login=? AND device_id=?").bind(auth.session.github_login,auth.deviceId).run();return response({ok:true,deleted:"all"})}
  const id=typeof body?.id==="string"?body.id:"";
  if(!/^[a-f0-9-]{16,64}$/i.test(id))return response({error:"Provide a valid lesson ID."},400);
  await env.DB.prepare("DELETE FROM agent_lessons WHERE id=? AND github_login=? AND device_id=?").bind(id,auth.session.github_login,auth.deviceId).run();
  return response({ok:true,deleted:id});
 }catch(error){console.error("[JARVIS lessons DELETE]",error?.message||error);return response({error:"Could not delete the lesson."},503)}
}
