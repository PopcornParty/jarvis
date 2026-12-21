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
