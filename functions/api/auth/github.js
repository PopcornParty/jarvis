import { sign, json } from "../../lib/security.js";
export async function onRequestGet({request,env}) {
  if(!env.GITHUB_CLIENT_ID||!env.JARVIS_SESSION_SECRET||!env.DB)return json({error:"GitHub connection is not configured. Add the OAuth credentials and D1 database first."},503);
  const state=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
  const sig=await sign(state,env.JARVIS_SESSION_SECRET);
  const url=new URL("/login/oauth/authorize","https://github.com");
  url.searchParams.set("client_id",env.GITHUB_CLIENT_ID);
  url.searchParams.set("redirect_uri",new URL("/api/auth/callback",request.url).toString());
  url.searchParams.set("scope","repo workflow");
  url.searchParams.set("state",state);
  return new Response(null,{status:302,headers:{Location:url.toString(),"Set-Cookie":`jarvis_oauth_state=${state}.${sig}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,"Cache-Control":"no-store"}});
}
