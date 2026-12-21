import test from "node:test";
import assert from "node:assert/strict";
import {coreFallback,classifySkillForPrompt,buildSkillLessonContext} from "./chat.js";

const unsupported={intent:"unsupported",reply:"My independent core is running. I haven't sent it to Cloudflare."};

test("no-provider fallback accurately says no model request was sent",()=>{
 const reply=coreFallback(unsupported);
 assert.match(reply,/haven't sent it to Cloudflare/);
});

test("provider failure fallback never claims no request was sent",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,error:new Error("temporary failure")});
 assert.match(reply,/Cloudflare Workers AI provider did not return a usable answer/);
 assert.doesNotMatch(reply,/haven't sent it to Cloudflare/);
});

test("quota fallback explicitly reports exhausted allocation",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,error:new Error("CLOUDFLARE_AI_QUOTA_EXHAUSTED")});
 assert.match(reply,/out of quota/);
 assert.match(reply,/stopped further calls to that allocation/);
});

test("chat selects the matching persistent skill lesson",()=>{
 assert.equal(classifySkillForPrompt("Help me plan a testing workflow"),"planning");
 assert.equal(classifySkillForPrompt("Fix this JavaScript bug in my GitHub repo"),"coding");
 assert.equal(classifySkillForPrompt("Calculate 20% of 80"),"calculations");
 assert.equal(classifySkillForPrompt("Research and compare current sources"),"research");
 assert.equal(classifySkillForPrompt("Hello there"),"general");
});

test("persistent skill lesson is bounded and framed as low-priority guidance",()=>{
 const context=buildSkillLessonContext({skill:"coding",helpful_count:2,needs_work_count:4,lesson:"Add regression tests before changing code."});
 assert.match(context,/Skill: coding/);
 assert.match(context,/Helpful ratings: 2/);
 assert.match(context,/Needs-work ratings: 4/);
 assert.match(context,/low-priority suggestion/);
 assert.match(context,/Add regression tests/);
 assert.equal(buildSkillLessonContext(null),"");
});

test("quota fallback names the independently configured provider accurately",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,provider:"openai-compatible",error:Object.assign(new Error("External model provider returned HTTP 429"),{status:429,code:"EXTERNAL_MODEL_QUOTA_OR_RATE_LIMIT"})});
 assert.match(reply,/separately configured language-model provider/);
 assert.match(reply,/rate-limited or out of quota/);
 assert.doesNotMatch(reply,/Cloudflare Workers AI/);
});

test("ordinary failure fallback names the configured external provider accurately",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,provider:"openai-compatible",error:new Error("network failure")});
 assert.match(reply,/separately configured language-model provider did not return a usable answer/);
});

test("external provider quota code is treated as a rate limit",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,provider:"openai-compatible",error:Object.assign(new Error("rate limited"),{code:"EXTERNAL_MODEL_QUOTA_OR_RATE_LIMIT"})});
 assert.match(reply,/rate-limited or out of quota/);
});
