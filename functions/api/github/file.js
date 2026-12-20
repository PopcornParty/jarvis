import { getSession, json } from "../../lib/security.js";
export async function onRequestGet({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const u=new URL(request.url),repo=u.searchParams.get("repo"),path=u.searchParams.get("path"),ref=u.searchParams.get("ref");
 if(!repo||!path||repo.length>200||path.length>500||! /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||path.startsWith("/")||path.split("/").includes(".."))return json({error:"A valid repository and file path are required."},400);
 const target=new URL(`https://api.github.com/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`);
 if(ref)target.searchParams.set("ref",ref);
 const r=await fetch(target,{headers:{Authorization:`Bearer ${s.access_token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"JARVIS"}});
 const d=await r.json(); if(!r.ok)return json({error:d.message||"File lookup failed."},r.status);
 if(Array.isArray(d)||d.type!=="file")return json({error:"The requested path is not a single file."},400);
 if(d.encoding!=="base64"||typeof d.content!=="string"||d.size>500000)return json({error:"Only text files smaller than 500 KB can be opened in this editor."},415);
 const bytes=Uint8Array.from(atob(d.content.replace(/\\s/g,"")),c=>c.charCodeAt(0));
 return json({repo,path,sha:d.sha,content:new TextDecoder().decode(bytes),default_branch:d._links?.git||null});
}
