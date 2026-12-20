import { getSession, json } from "../../lib/security.js";
export async function onRequestGet({request,env}) { const session=await getSession(request,env); const owner=String(session?.github_login||"").toLowerCase()==="popcornparty"; return json({connected:owner,login:owner?session.github_login:null}); }
