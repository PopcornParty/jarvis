import { sign, verify, cookie, json, sessionCookie } from "../../lib/security.js";
export async function onRequestGet({request,env}) {
  const url=new URL(request.url), code=url.searchParams.get("code"), state=url.searchParams.get("state");
  const stored=cookie(request,"jarvis_oauth_state"), [saved,sig]=stored.split(".");
  if(!code||!state||state!==saved||!await verify(saved,sig,env.JARVIS_SESSION_SECRET))return json({error:"GitHub authorisation could not be verified. Please try connecting again."},400);
  const tokenResponse=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code})});
  const tokenData=await tokenResponse.json();
  if(!tokenResponse.ok||!tokenData.access_token)return json({error:"GitHub did not approve the connection."},502);
  const userResponse=await fetch("https://api.github.com/user",{headers:{Authorization:`Bearer ${tokenData.access_token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"JARVIS"}});
  if(!userResponse.ok)return json({error:"Could not verify the GitHub account."},502);
  const user=await userResponse.json();
  if(String(user.login||"").toLowerCase()!=="popcornparty")return json({error:"This JARVIS instance is private. Sign in with the authorised PopcornParty GitHub account."},403);
  const id=crypto.randomUUID(), expires=Date.now()+30*24*60*60*1000;
  await env.DB.prepare("INSERT INTO sessions (id,access_token,github_login,expires_at,created_at) VALUES (?,?,?,?,?)").bind(id,tokenData.access_token,user.login,expires,Date.now()).run();
  const signature=await sign(id,env.JARVIS_SESSION_SECRET);
  const headers=new Headers({Location:"/?connected=github","Cache-Control":"no-store"});
  headers.append("Set-Cookie",sessionCookie(id+"."+signature));
  headers.append("Set-Cookie","jarvis_oauth_state=; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
  return new Response(null,{status:302,headers});
}
