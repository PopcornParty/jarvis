import test from "node:test";
import assert from "node:assert/strict";
import {onRequestGet as getSettings,onRequestPost as saveSettings} from "./agent-settings.js";
import {onRequestGet as getProgress} from "./agent-progress.js";
import {sign} from "../lib/security.js";
const secret="jarvis-controls-test-secret",sessionId="controls-session-123456";
async function setup({progress=null,setting=null}={}){
 const signature=await sign(sessionId,secret),calls=[];
 const env={JARVIS_SESSION_SECRET:secret,DB:{prepare(sql){return {bind(...args){return {
  first:async()=>sql.startsWith("SELECT id, access_token")?{id:sessionId,access_token:"token",github_login:"PopcornParty",expires_at:Date.now()+60000}:sql.startsWith("SELECT enabled_roles")?setting:sql.startsWith("SELECT payload")?progress:null,
  run:async()=>{calls.push({sql,args});return {success:true}}
 }}}}}};
 const request=(path="/api/agent-settings",method="GET",body)=>new Request("https://jarvis.example"+path,{method,headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"X-JARVIS-Device":"0123456789abcdef","Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
 return {env,request,calls};
}
test("agent settings default to the full specialist team",async()=>{
 const x=await setup();const r=await getSettings({request:x.request(),env:x.env});const data=await r.json();
 assert.equal(r.status,200);assert.equal(data.roles.length,15);assert.ok(data.required.includes("critic"));assert.equal(data.enabled.length,15);
});
test("agent settings preserve mandatory safeguards when saving",async()=>{
 const x=await setup();const r=await saveSettings({request:x.request("/api/agent-settings","POST",{enabled:["architect"]}),env:x.env});const data=await r.json();
 assert.equal(r.status,200);assert.ok(data.enabled.includes("architect"));assert.ok(data.enabled.includes("critic"));assert.ok(data.enabled.includes("security-reviewer"));assert.ok(data.enabled.includes("test-engineer"));assert.equal(x.calls.length,1);
});
test("agent settings reject unknown roles",async()=>{
 const x=await setup();const r=await saveSettings({request:x.request("/api/agent-settings","POST",{enabled:["super-admin"]}),env:x.env});
 assert.equal(r.status,400);
});
test("live progress is returned only for the authenticated device and request",async()=>{
 const x=await setup({progress:{payload:JSON.stringify({stage:"workers",planned:2,completed:1,failed:0}),updated_at:123}});
 const r=await getProgress({request:x.request("/api/agent-progress?id=abcdefabcdefabcdef"),env:x.env});const data=await r.json();
 assert.equal(r.status,200);assert.equal(data.progress.stage,"workers");assert.equal(data.updated_at,123);
});
