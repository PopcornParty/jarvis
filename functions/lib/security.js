const encoder = new TextEncoder();
const decoder = new TextDecoder();
function b64(bytes) { return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\\+/g,"-").replace(/\\//g,"_"); }
function unb64(value) { const s=value.replace(/-/g,"+").replace(/_/g,"/"); return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0)); }
async function key(secret) { return crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]); }
export async function sign(value, secret) { const k=await key(secret); return b64(await crypto.subtle.sign("HMAC",k,encoder.encode(value))); }
export async function verify(value, signature, secret) { if(!value||!signature||!secret)return false; const k=await key(secret); return crypto.subtle.verify("HMAC",k,unb64(signature),encoder.encode(value)); }
export function cookie(request,name) { const raw=request.headers.get("Cookie")||""; const part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"=")); return part?decodeURIComponent(part.slice(name.length+1)):""; }
export function json(data,status=200,extra={}) { return Response.json(data,{status,headers:{"Cache-Control":"no-store",...extra}}); }
export function safeEqual(a,b) { if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false; let n=0; for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i); return n===0; }
export async function getSession(request,env) {
  const raw=cookie(request,"jarvis_session"), secret=env.JARVIS_SESSION_SECRET;
  if(!raw||!secret||!env.DB)return null;
  const [id,sig]=raw.split(".");
  if(!id||!await verify(id,sig,secret))return null;
  const row=await env.DB.prepare("SELECT id, access_token, github_login, expires_at FROM sessions WHERE id=? AND expires_at>?").bind(id,Date.now()).first();
  return row||null;
}
export function sessionCookie(value,maxAge=2592000) { return `jarvis_session=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`; }
