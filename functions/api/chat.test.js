import test from "node:test";
import assert from "node:assert/strict";
import {coreFallback} from "./chat.js";

const unsupported={intent:"unsupported",reply:"My independent core is running. I haven't sent it to Cloudflare."};

test("no-provider fallback accurately says no model request was sent",()=>{
 const reply=coreFallback(unsupported);
 assert.match(reply,/haven't sent it to Cloudflare/);
});

test("provider failure fallback never claims no request was sent",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,error:new Error("temporary failure")});
 assert.match(reply,/attempted the configured Cloudflare Workers AI provider/);
 assert.doesNotMatch(reply,/haven't sent it to Cloudflare/);
});

test("quota fallback explicitly reports exhausted allocation",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,error:new Error("CLOUDFLARE_AI_QUOTA_EXHAUSTED")});
 assert.match(reply,/allocation is exhausted/);
 assert.match(reply,/stopped further model calls/);
});
