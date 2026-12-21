import test from "node:test";
import assert from "node:assert/strict";
import {loadOrTeachSpecialist,formatSpecialistContext} from "./specialists.js";

test("specialist without persistent storage uses bounded role guidance",async()=>{
 let calls=0;
 const result=await loadOrTeachSpecialist({env:{},role:"research-analyst",baseGuidance:"Separate facts from assumptions.",sharedKnowledge:"irrelevant",owner:"",deviceId:"",ask:async()=>{calls++;return "{}";},model:"test"});
 assert.equal(calls,0);
 assert.equal(result.status,"provisional");
 assert.match(formatSpecialistContext(result),/Separate facts from assumptions/);
});

test("specialist context includes only its curated pack and lessons",()=>{
 const context=formatSpecialistContext({profile:{mission:"Test one domain",playbook:"Use evidence",knowledge:"Domain facts",examples:"Good example",checks:"Verify claims"},lessons:["Avoid unsupported claims"],status:"certified",version:3});
 assert.match(context,/Test one domain/);
 assert.match(context,/Avoid unsupported claims/);
 assert.match(context,/certified/);
 assert.match(context,/version 3/);
});
