import { getSession, json } from "../../lib/security.js";
export async function onRequestPost({request,env}) {
 const session=await getSession(request,env);
 if(session&&env.DB)await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(session.id).run();
 return json({ok:true},200,{"Set-Cookie":"jarvis_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"});
}
