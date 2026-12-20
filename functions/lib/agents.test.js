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

test("parsePlan accepts the expanded engineering disciplines",()=>{
 const plan=parsePlan(JSON.stringify({tasks:[{role:"performance-engineer",task:"Profile hot paths"},{role:"accessibility-reviewer",task:"Check keyboard use"},{role:"devops-engineer",task:"Review deployment"}]}));
 assert.deepEqual(plan.tasks.map(x=>x.role),["performance-engineer","accessibility-reviewer","devops-engineer"]);
});
test("parsePlan sanitises IDs and bounds task fields",()=>{
 const plan=parsePlan(JSON.stringify({tasks:[{id:"bad id!","role":"architect",task:"x".repeat(3000),success:"y".repeat(500)}]}));
 assert.equal(plan.tasks[0].id,"badid");
 assert.equal(plan.tasks[0].task.length,1800);
 assert.equal(plan.tasks[0].success.length,350);
});
test("latest user message controls orchestration routing",()=>{
 assert.equal(shouldOrchestrate([{role:"user",content:"Hi"},{role:"assistant",content:"Let me code a long thing"}]),false);
 assert.equal(shouldOrchestrate([{role:"user",content:"Please help me fix and debug this large repository project with a complete implementation and regression tests."}]),true);
});

test("parsePlan replaces empty and duplicate task identifiers",()=>{
 const plan=parsePlan(JSON.stringify({tasks:[
  {id:"!!!",role:"architect",task:"Plan"},
  {id:"!!!",role:"critic",task:"Review"}
 ]}));
 assert.deepEqual(plan.tasks.map(x=>x.id),["task-1","task-2"]);
 assert.equal(new Set(plan.tasks.map(x=>x.id)).size,2);
});
test("planner accepts specialist roles while enforcing the eight-worker cap",()=>{
 const roles=["architect","domain-expert","implementation-specialist","research-analyst","critic","security-reviewer","test-engineer","user-advocate","fact-checker","performance-engineer","accessibility-reviewer","data-engineer","api-integrator","documentation-writer","devops-engineer"];
 const plan=parsePlan(JSON.stringify({tasks:roles.map((role,i)=>({id:"r"+i,role,task:"Review "+role}))}));
 assert.equal(plan.tasks.length,8);\n assert.deepEqual(plan.tasks.map(x=>x.role),roles.slice(0,8));
});
