// Voice generation is intentionally local/browser-native to keep JARVIS completely free.
export async function onRequestPost(){
 return Response.json({error:"JARVIS voice uses your device's built-in speech engine. No paid voice service is enabled."},{status:410,headers:{"Cache-Control":"no-store"}});
}
