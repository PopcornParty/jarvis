import { getSession, json } from "../lib/security.js";
function decode(s){return s.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">");}
export async function onRequestGet({request,env}) {
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!=="popcornparty")return json({error:"Sign in with the authorised PopcornParty GitHub account."},401);
 const q=new URL(request.url).searchParams.get("q")?.trim();
 if(!q||q.length>180)return json({error:"Enter a research query (max 180 characters)."},400);
 try {
  const response=await fetch("https://html.duckduckgo.com/html/?q="+encodeURIComponent(q),{headers:{"User-Agent":"Mozilla/5.0 (compatible; JARVIS/1.0)","Accept":"text/html"}});
  if(!response.ok)return json({error:"The search provider is temporarily unavailable."},502);
  const html=await response.text(),results=[];
  const anchorPattern=/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  for(const match of html.matchAll(anchorPattern)){
   let url=decode(match[1]);try{const parsed=new URL(url);if(parsed.hostname.includes("duckduckgo.com")&&parsed.searchParams.has("uddg"))url=parsed.searchParams.get("uddg")}catch{continue}
   if(!url.startsWith("https://")&&!url.startsWith("http://"))continue;
   const around=html.slice(match.index,match.index+1800);
   const snippetMatch=around.match(/class="result__snippet"[^>]*>([\s\S]*?)</);
   results.push({title:decode(match[2].replace(/<[^>]+>/g,"").trim()),url,snippet:decode((snippetMatch?.[1]||"").replace(/<[^>]+>/g,"").trim())});
   if(results.length===8)break;
  }
  return json({query:q,provider:"DuckDuckGo",results,notice:"Search results are leads, not verified facts. Open and check original sources before relying on them."});
 }catch{return json({error:"Web research could not complete. Try again shortly."},502)}
}
