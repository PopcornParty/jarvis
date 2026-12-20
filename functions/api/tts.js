export async function onRequestPost({request,env}) {
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 if(env.JARVIS_TTS_ENABLED!=="true")return Response.json({error:"Natural voice is disabled until its usage cost is explicitly approved."},{status:503,headers});
 if(!env.AI||typeof env.AI.run!=="function")return Response.json({error:"Voice service is not configured."},{status:503,headers});
 let body;try{body=await request.json()}catch{return Response.json({error:"Invalid request."},{status:400,headers})}
 const text=typeof body?.text==="string"?body.text.trim():"";
 if(!text||text.length>1800)return Response.json({error:"Text must be between 1 and 1800 characters."},{status:400,headers});
 try{
  const audio=await env.AI.run("@cf/deepgram/aura-1",{text,speaker:"helios",encoding:"mp3"},{returnRawResponse:true});
  if(audio instanceof Response)return new Response(audio.body,{status:200,headers:{...headers,"Content-Type":audio.headers.get("Content-Type")||"audio/mpeg"}});
  if(audio instanceof ReadableStream)return new Response(audio,{status:200,headers:{...headers,"Content-Type":"audio/mpeg"}});
  return new Response(audio,{status:200,headers:{...headers,"Content-Type":"audio/mpeg"}});
 }catch{return Response.json({error:"Natural voice generation failed. Check Cloudflare Workers AI availability and usage limits."},{status:502,headers})}
}