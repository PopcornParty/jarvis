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
 assert.match(reply,/attempted the configured Cloudflare Workers AI provider/);
 assert.doesNotMatch(reply,/haven't sent it to Cloudflare/);
});

test("quota fallback explicitly reports exhausted allocation",()=>{
 const reply=coreFallback(unsupported,{providerAttempted:true,error:new Error("CLOUDFLARE_AI_QUOTA_EXHAUSTED")});
 assert.match(reply,/allocation is exhausted/);
 assert.match(reply,/stopped further model calls/);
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
