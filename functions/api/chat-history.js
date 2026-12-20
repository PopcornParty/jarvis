import { getSession, json } from "../lib/security.js";

function device(request) {
  const id=request.headers.get("X-JARVIS-Device")||"";
  return /^[a-f0-9-]{16,64}$/i.test(id)?id:null;
}

export async function onRequestGet({request,env}) {
  const session=await getSession(request,env);
  if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
  const deviceId=device(request);
  if(!deviceId)return json({error:"Invalid device identifier."},400);
  const result=await env.DB.prepare("SELECT role, content, created_at FROM chat_messages WHERE github_login=? AND device_id=? ORDER BY id DESC LIMIT 200").bind(session.github_login,deviceId).all();
  return json({messages:(result.results||[]).reverse()});
}

export async function onRequestPost({request,env}) {
  const session=await getSession(request,env);
  if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
  const deviceId=device(request);
  if(!deviceId)return json({error:"Invalid device identifier."},400);
  let body;try{body=await request.json()}catch{return json({error:"Invalid JSON."},400)}
  if(!Array.isArray(body.messages)||body.messages.length>200)return json({error:"A maximum of 200 messages can be saved."},400);
  const messages=[];
  for(const item of body.messages){
    if(!item||!["user","assistant"].includes(item.role)||typeof item.content!=="string"||!item.content.trim()||item.content.length>8000)return json({error:"Invalid chat message."},400);
    messages.push({role:item.role,content:item.content.trim()});
  }
  const statements=[
    env.DB.prepare("DELETE FROM chat_messages WHERE github_login=? AND device_id=?").bind(session.github_login,deviceId),
    ...messages.map(item=>env.DB.prepare("INSERT INTO chat_messages (github_login,device_id,role,content,created_at) VALUES (?,?,?,?,?)").bind(session.github_login,deviceId,item.role,item.content,Date.now()))
  ];
  await env.DB.batch(statements);
  return json({ok:true,saved:messages.length});
}

export async function onRequestDelete({request,env}) {
  const session=await getSession(request,env);
  if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
  const deviceId=device(request);
  if(!deviceId)return json({error:"Invalid device identifier."},400);
  await env.DB.prepare("DELETE FROM chat_messages WHERE github_login=? AND device_id=?").bind(session.github_login,deviceId).run();
  return json({ok:true});
}
