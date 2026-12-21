import test from "node:test";
import assert from "node:assert/strict";
import {parsePlan,shouldOrchestrate,runMultiAgent,normaliseEnabledRoles,modelFor} from "./agents.js";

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
 assert.equal(plan.tasks.length,12);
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
test("concise substantial coding requests enter the specialist workflow",()=>{\n assert.equal(shouldOrchestrate([{role:"user",content:"Build a calculator app"}]),true);\n assert.equal(shouldOrchestrate([{role:"user",content:"Fix the bug in my script"}]),true);\n assert.equal(shouldOrchestrate([{role:"user",content:"Add dark mode to my website"}]),true);\n});\ntest("short ordinary questions stay on the direct path",()=>{\n assert.equal(shouldOrchestrate([{role:"user",content:"What is a JavaScript function?"}]),false);\n assert.equal(shouldOrchestrate([{role:"user",content:"Can you fix this?"}]),false);\n assert.equal(shouldOrchestrate([{role:"user",content:"Hi"}]),false);\n});\ntest("latest user message controls orchestration routing",()=>{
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
 assert.equal(plan.tasks.length,12);
 assert.deepEqual(plan.tasks.map(x=>x.role),roles.slice(0,12));
});

test("disabled optional roles are excluded while quality safeguards remain enabled",()=>{
 const roles=normaliseEnabledRoles(["architect"]);
 assert.deepEqual(roles,["architect","critic","security-reviewer","test-engineer"]);
 const plan=parsePlan(JSON.stringify({tasks:[{role:"devops-engineer",task:"Review deploy"},{role:"architect",task:"Design"}]}),roles);
 assert.equal(plan.tasks[0].role,"architect");
 assert.equal(plan.tasks[1].role,"architect");
});
test("flat specialist team runs alongside the principal and reports progress",async()=>{
 const events=[];
 const env={AI:{async run(_model,payload){
  const system=payload.messages[0]?.content||"";
  if(system.includes("principal intelligence. Identify the actual goal"))return {response:JSON.stringify({goal:"Answer request",strategy:"Use one specialist",tasks:[{id:"arch",role:"architect",task:"Identify the architecture"}]})};
  if(system.includes("principal JARVIS intelligence. Independently analyse"))return {response:"Independent principal analysis: preserve the existing API contract."};
  if(system.includes("task-specific JARVIS specialist agent"))return {response:"The architecture should preserve the existing API contract."};
  if(system.includes("Independently score this specialist result"))return {response:JSON.stringify({score:9,issues:[]})};
  if(system.includes("principal intelligence and final decision-maker"))return {response:"Preserve the existing API contract and add regression coverage."};
  if(system.includes("Independently audit the final answer"))return {response:JSON.stringify({score:9,issues:[]})};
  throw Error("Unexpected model stage: "+system.slice(0,100));
 }}};
 const result=await runMultiAgent(env,[{role:"system",content:"Use rigorous reasoning."},{role:"user",content:"Please design a substantial change while preserving the existing API and tests."}],[],{enabledRoles:["architect"],onProgress:event=>events.push(event)});
 assert.equal(result.stats.planned,1);
 assert.equal(result.stats.completed,1);
 assert.equal(result.stats.children,0);
 assert.equal(result.stats.generations,0);
 assert.equal(result.stats.parallel_principal,true);
 assert.equal(result.stats.failed,0);
 assert.equal(result.workers[0].status,"completed");
 assert.ok(events.some(event=>event.stage==="planning"));
 assert.ok(events.some(event=>event.stage==="agent-start"&&event.agents?.some(agent=>agent.status==="running")));
 assert.ok(events.some(event=>event.stage==="evaluation"));
 assert.equal(events.at(-1).stage,"complete");
});


test("voice-mode orchestration keeps the original fixed team without recursive spawning",async()=>{
 let delegationCalls=0;
 const env={AI:{async run(_model,payload){
  const system=payload.messages[0]?.content||"";
  if(system.includes("principal intelligence. Identify the actual goal"))return {response:JSON.stringify({goal:"Voice request",strategy:"One specialist",tasks:[{id:"voice-arch",role:"architect",task:"Answer the voice request"}]})};
  if(system.includes("principal JARVIS intelligence. Independently analyse"))return {response:"Independent concise voice analysis."};
  if(system.includes("task-specific JARVIS specialist agent"))return {response:"A concise voice-safe answer."};
  if(system.includes("Independently score this specialist result"))return {response:JSON.stringify({score:9,issues:[]})};
  if(system.includes("principal intelligence and final decision-maker"))return {response:"A concise voice-safe answer."};
  if(system.includes("Independently audit the final answer"))return {response:JSON.stringify({score:9,issues:[]})};
  if(system.includes("delegation supervisor")){delegationCalls++;return {response:JSON.stringify({tasks:[{id:"must-not-run",role:"child",guidance:"Do more work.",task:"Spawn a child agent for this voice request."}]})};}
  throw Error("Unexpected voice-mode model stage: "+system.slice(0,80));
 }}};
 const result=await runMultiAgent(env,[{role:"system",content:"Original voice system prompt."},{role:"user",content:"Please explain this substantial technical issue clearly and briefly for voice chat."}],[],{enabledRoles:["architect"],voiceMode:true});
 assert.equal(result.stats.planned,1);
 assert.equal(result.stats.children,0);
 assert.equal(delegationCalls,0);
});

test("specialist roles route to distinct model families and honour explicit overrides",()=>{
 const defaults={};
 assert.equal(modelFor(defaults,"architect"),"@cf/qwen/qwen3.8-27b");
 assert.equal(modelFor(defaults,"implementation-specialist"),"@cf/qwen/qwen2.5-coder-32b-instruct");
 assert.equal(modelFor(defaults,"research-analyst"),"@cf/meta/llama-3.3-70b-instruct-fp8-fast");
 assert.equal(modelFor(defaults,"critic"),"@cf/mistralai/mistral-small-3.1-24b-instruct");
 assert.equal(modelFor({JARVIS_CODER_MODEL:"@cf/custom/coder"},"implementation-specialist"),"@cf/custom/coder");
});
