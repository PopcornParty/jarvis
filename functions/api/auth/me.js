import { getSession, json } from "../../lib/security.js";
export async function onRequestGet({request,env}) { const session=await getSession(request,env); return json({connected:Boolean(session),login:session?.github_login||null}); }
