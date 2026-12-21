import test from "node:test";
import assert from "node:assert/strict";
import {onRequestGet,onRequestPost,onRequestDelete} from "./agent-lessons.js";

test("manual lesson API is permanently disabled",async()=>{
 const request=new Request("https://jarvis.example/api/agent-lessons",{method:"GET"});
 assert.equal((await onRequestGet({request,env:{}})).status,410);
 const post=new Request("https://jarvis.example/api/agent-lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lesson:"Do not use manual lessons."})});
 assert.equal((await onRequestPost({request:post,env:{}})).status,410);
 const del=new Request("https://jarvis.example/api/agent-lessons",{method:"DELETE"});
 assert.equal((await onRequestDelete({request:del,env:{}})).status,410);
});
