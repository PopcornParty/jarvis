import { getSession, json } from "../../lib/security.js";
export async function onRequestGet({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const r=await fetch("https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member", {headers:{Authorization:`Bearer ${s.access_token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"JARVIS"}});
 if(!r.ok)return json({error:"GitHub repository lookup failed."},r.status);
 const data=await r.json(); return json({repos:data.map(x=>({full_name:x.full_name,private:x.private,default_branch:x.default_branch,html_url:x.html_url}))});
}
