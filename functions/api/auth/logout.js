import { getSession, json, sessionCookie } from "../../lib/security.js";
export async function onRequestPost({request,env}) {
 const session=await getSession(request,env);
 if(session&&env.DB)await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(session.id).run();
 return json({ok:true},{headers:{"Set-Cookie":sessionCookie("",0)}});
}
