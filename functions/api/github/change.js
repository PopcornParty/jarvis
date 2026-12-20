import { getSession, json } from "../../lib/security.js";
const GH="https://api.github.com";
async function gh(token,path,method="GET",body) {
 const r=await fetch(GH+path,{method,headers:{Authorization:`Bearer ${token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"JARVIS","Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
 const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.message||`GitHub request failed (${r.status})`); return d;
}
export async function onRequestPost({request,env}) {
 const s=await getSession(request,env); if(!s||String(s.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON."},400)}
 const {repo,path,content,base,approved,expectedSha}=b||{};
 if(approved!==true)return json({error:"Explicit approval is required before writing files."},400);
 if(typeof repo!=="string"||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||typeof path!=="string"||!path||path.length>500||path.startsWith("/")||path.split("/").includes("..")||typeof content!=="string"||content.length>500000||typeof expectedSha!=="string"||! /^[a-f0-9]{40}$/i.test(expectedSha))return json({error:"Invalid change payload. Re-open the file before proposing an edit."},400);
 try {
  const meta=await gh(s.access_token,`/repos/${repo}`);
  const branch=base||meta.default_branch;
  const ref=await gh(s.access_token,`/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  const old=await gh(s.access_token,`/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(ref.object.sha)}`);
  if(old.type!=="file"||old.sha!==expectedSha)return json({error:"This file changed after you opened it. Re-open the latest version before proposing your edit."},409);
  const branchName=`jarvis/${Date.now()}-update`;
  await gh(s.access_token,`/repos/${repo}/git/refs`,"POST",{ref:`refs/heads/${branchName}`,sha:ref.object.sha});
  const payload={message:"JARVIS: update "+path,content:btoa(unescape(encodeURIComponent(content))),branch:branchName,sha:old.sha};
  await gh(s.access_token,`/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`,"PUT",payload);
  const pr=await gh(s.access_token,`/repos/${repo}/pulls`,"POST",{title:"JARVIS code change: "+path,head:branchName,base:branch,body:"Automated change proposed by JARVIS. Review the diff and CI checks before merging.",draft:true});
  return json({ok:true,branch:branchName,pull_request:pr.html_url,number:pr.number});
 } catch(e) { return json({error:e.message||"The GitHub change failed."},502); }
}
