import test from "node:test";
import assert from "node:assert/strict";
import {parsePlan,shouldOrchestrate} from "./agents.js";

test("parsePlan accepts valid specialist assignments",()=>{
 const plan=parsePlan(JSON.stringify({goal:"Build a useful tool",strategy:"Inspect then implement",tasks:[{id:"a",role:"architect",task:"Design the system",success:"Clear design"},{id:"b",role:"test-engineer",task:"Define tests"}]}));
 assert.equal(plan.goal,"Build a useful tool");
 assert.equal(plan.tasks.length,2);
 assert.equal(plan.tasks[0].role,"architect");
 assert.equal(plan.tasks[1].role,"test-engineer");
});
test("parsePlan rejects malformed or empty plans",()=>{
 assert.equal(parsePlan("not json"),null);
 assert.equal(parsePlan(JSON.stringify({goal:"nothing",tasks:[]})),null);
});
test("parsePlan caps team size and normalises unknown roles",()=>{
 const tasks=Array.from({length:12},(_,i)=>({id:"w"+i,role:"made-up-role",task:"Do independent work "+i}));
 const plan=parsePlan(JSON.stringify({tasks}));
 assert.equal(plan.tasks.length,8);
 assert.equal(plan.tasks[0].role,"domain-expert");
});
test("simple chat stays on the direct path",()=>{
 assert.equal(shouldOrchestrate([{role:"user",content:"Hi, how are you?"}]),false);
});
test("substantial engineering and research tasks use orchestration",()=>{
 assert.equal(shouldOrchestrate([{role:"user",content:"Please implement a complete new feature in this repository, inspect the existing architecture, add robust tests, handle error cases, and explain how to deploy it safely."}]),true);
});
