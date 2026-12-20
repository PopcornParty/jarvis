const API="https://api.tts.ai";
const MAX_CHARS=460;
const sleep=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
export async function onRequestPost({request}) {
 const headers={"Cache-Control":"no-store","Content-Type":"audio/mpeg","X-Content-Type-Options":"nosniff"};
 let body;
 try{body=await request.json()}catch{return Response.json({error:"Invalid request."},{status:400})}
 const text=typeof body?.text==="string"?body.text.trim():"";
 if(!text||text.length>MAX_CHARS)return Response.json({error:"Voice text must be between 1 and 460 characters."},{status:400});
 try{
  const submitted=await fetch(API+"/v1/tts/",{
   method:"POST",
   headers:{"Content-Type":"application/json","Accept":"application/json, audio/mpeg"},
   body:JSON.stringify({model:"kokoro",voice:"bm_george",language:"en",format:"mp3",text})
  });
  if(!submitted.ok)return Response.json({error:submitted.status===429?"Free voice quota reached.":"Voice provider rejected the request."},{status:submitted.status===429?429:502});
  const type=submitted.headers.get("content-type")||"";
  if(type.includes("audio/"))return new Response(submitted.body,{status:200,headers});
  const job=await submitted.json();
  if(job.error)return Response.json({error:"Voice generation failed."},{status:502});
  if(!job.uuid)return Response.json({error:"Voice provider returned an unexpected response."},{status:502});
  let result=null;
  for(let attempt=0;attempt<14;attempt++){
   await sleep(1200);
   const poll=await fetch(API+"/v1/speech/results/?uuid="+encodeURIComponent(job.uuid),{headers:{"Accept":"application/json"}});
   if(!poll.ok)continue;
   const data=await poll.json();
   if(data.status==="failed")return Response.json({error:"Voice generation failed."},{status:502});
   if(data.status==="completed"&&typeof data.result_url==="string"){result=data.result_url;break}
  }
  if(!result)return Response.json({error:"Voice generation took too long. Please try again."},{status:504});
  const audioUrl=new URL(result);
  if(audioUrl.protocol!=="https:"||audioUrl.hostname!=="api.tts.ai")return Response.json({error:"Invalid audio result location."},{status:502});
  const audio=await fetch(audioUrl.toString());
  if(!audio.ok||!audio.headers.get("content-type")?.includes("audio"))return Response.json({error:"Could not retrieve generated audio."},{status:502});
  return new Response(audio.body,{status:200,headers});
 }catch{
  return Response.json({error:"Natural voice service is unavailable right now."},{status:502});
 }
}
