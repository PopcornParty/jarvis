const gone=()=>Response.json({error:"Manual lessons have been removed. JARVIS now learns only from independently evaluated specialist outcomes and recorded feedback."},{status:410,headers:{"Cache-Control":"no-store"}});
export async function onRequestGet(){return gone();}
export async function onRequestPost(){return gone();}
export async function onRequestDelete(){return gone();}
