import test from "node:test";
import assert from "node:assert/strict";
import {call} from "./self-training.js";

test("self-training stops immediately on exhausted Workers AI quota",async()=>{
 let attempts=0;
 await assert.rejects(()=>call({AI:{async run(){attempts++;throw new Error("CLOUDFLARE_AI_QUOTA_EXHAUSTED: daily free allocation exhausted");}}},"@cf/test/model",[],100),error=>error.code==="AI_QUOTA_EXHAUSTED");
 assert.equal(attempts,1);
});

test("self-training keeps transient retries for non-quota failures",async()=>{
 let attempts=0;
 const response=await call({AI:{async run(){attempts++;if(attempts===1)throw new Error("temporary network failure");return {response:"ok"};}}},"@cf/test/model",[],100);
 assert.equal(response,"ok");
 assert.equal(attempts,2);
});

test("self-training stops immediately on an external provider HTTP 429",async()=>{
 let attempts=0;
 const env={JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"test-key",JARVIS_OPENAI_MODEL:"test-model"};
 const original=globalThis.fetch;
 globalThis.fetch=async()=>{attempts++;return new Response("rate limited",{status:429});};
 try{
  await assert.rejects(()=>call(env,"test-model",[],100),error=>error.code==="AI_QUOTA_EXHAUSTED"&&/configured model provider is rate-limited/.test(error.message));
  assert.equal(attempts,1);
 }finally{globalThis.fetch=original;}
});
