import test from "node:test";
import assert from "node:assert/strict";
import {onRequestGet,onRequestPost,onRequestDelete} from "./agent-lessons.js";
import {sign} from "../lib/security.js";
const secret="test-jarvis-session-secret",sessionId="session-1234567890";
async function setup({device="0123456789abcdef",rows=[]}={}){
 const calls=[];
 const env={
  JARVIS_SESSION_SECRET:secret,
  DB:{
   prepare(sql){
    return {
     bind(...args){
      return {
       first:async()=>{
        if(sql.startsWith("SELECT id, access_token"))return {id:sessionId,access_token:"token",github_login:"PopcornParty",expires_at:Date.now()+60000};
        if(sql.startsWith("SELECT COUNT"))return {total:rows.length};
        return null;
       },
       all:async()=>({results:rows}),
       run:async()=>{
        calls.push({sql,args});
        if(sql.startsWith("INSERT"))rows.push({id:args[0],lesson:args[3],created_at:args[4]});
        if(sql.startsWith("DELETE"))rows.length=0;
        return {success:true};
       }
      };
     }
    };
   }
  }
 };
 const signature=await sign(sessionId,secret);
 const request=(method="GET",body)=>new Request("https://jarvis.example/api/agent-lessons",{method,headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"X-JARVIS-Device":device,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
 return {env,request,calls,rows};
}
test("lesson management rejects unauthenticated users",async()=>{
 const r=await onRequestGet({request:new Request("https://jarvis.example/api/agent-lessons"),env:{}});
 assert.equal(r.status,401);
});
test("lesson management validates device IDs and lesson length",async()=>{
 const bad=await setup({device:"bad"});
 assert.equal((await onRequestGet({request:bad.request(),env:bad.env})).status,400);
 const good=await setup();
 assert.equal((await onRequestPost({request:good.request("POST",{lesson:"short"}),env:good.env})).status,400);
});
test("owner can save and list device-scoped lessons",async()=>{
 const x=await setup();
 const saved=await onRequestPost({request:x.request("POST",{lesson:"Check existing tests before editing code."}),env:x.env});
 assert.equal(saved.status,201);
 const data=await (await onRequestGet({request:x.request(),env:x.env})).json();
 assert.equal(data.items.length,1);
 assert.equal(data.items[0].lesson,"Check existing tests before editing code.");
});
test("owner can delete all lessons for the current device",async()=>{
 const x=await setup({rows:[{id:"lesson-1",lesson:"A useful lesson",created_at:1}]});
 const r=await onRequestDelete({request:x.request("DELETE",{all:true}),env:x.env});
 assert.equal(r.status,200);
 assert.equal(x.calls.length,1);
 assert.match(x.calls[0].sql,/DELETE FROM agent_lessons/);
});
