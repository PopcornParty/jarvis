import { json } from "../lib/security.js";
function decode(s){return s.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">");}
export async function onRequestGet({request}) {
 const q=new URL(request.url).searchParams.get("q")?.trim();
 if(!q||q.length>180)return json({error:"Enter a research query (max 180 characters)."},400);
 try {
  const target="https://html.duckduckgo.com/html/?q="+encodeURIComponent(q);
  const response=await fetch(target,{headers:{"User-Agent":"Mozilla/5.0 (compatible; JARVIS/1.0)","Accept":"text/html"}});
  if(!response.ok)return json({error:"The search provider is temporarily unavailable."},502);
  const html=await response.text();
  const results=[]; const blocks=html.match(/<div class="result[^>]*>[\\s\\S]*?<\\/div>\\s*<\\/div>/g)||[];
  for(const block of blocks.slice(0,8)){
   const a=block.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>/);
   const sn=block.match(/class="result__snippet"[^>]*>([\\s\\S]*?)<\\/);
   if(!a)continue;
   let url=decode(a[1]); try{const parsed=new URL(url); if(parsed.hostname.includes("duckduckgo.com")&&parsed.searchParams.has("uddg"))url=parsed.searchParams.get("uddg");}catch{continue}
   if(!/^https?:\\/\\//.test(url))continue;
   results.push({title:decode(a[2].replace(/<[^>]+>/g,"").trim()),url,snippet:decode((sn?.[1]||"").replace(/<[^>]+>/g,"").trim())});
  }
  return json({query:q,provider:"DuckDuckGo",results,notice:"Search results are leads, not verified facts. Open and check original sources before relying on them."});
 } catch { return json({error:"Web research could not complete. Try again shortly."},502); }
}
