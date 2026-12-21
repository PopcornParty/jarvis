import test from "node:test";
import assert from "node:assert/strict";
import {allowedPath,parseChanges} from "./self-improve.js";

test("self-improvement accepts application and test source but blocks security and deployment files",()=>{
 assert.equal(allowedPath("public/app.js"),true);
 assert.equal(allowedPath("public/index.html"),true);
 assert.equal(allowedPath("public/styles.css"),true);
 assert.equal(allowedPath("public/agents.js"),true);
 assert.equal(allowedPath("functions/lib/agents.js"),true);
 assert.equal(allowedPath("functions/lib/identity.js"),true);
 assert.equal(allowedPath("functions/lib/specialists.js"),true);
 assert.equal(allowedPath("functions/lib/agents.test.js"),true);
 assert.equal(allowedPath("functions/api/chat.js"),false);
 assert.equal(allowedPath("functions/api/research.js"),false);
 assert.equal(allowedPath("functions/api/auth/callback.js"),false);
 assert.equal(allowedPath("functions/api/github/change.js"),false);
 assert.equal(allowedPath("functions/api/security.js"),false);
 assert.equal(allowedPath("functions/lib/security.js"),false);
 assert.equal(allowedPath("migrations/0005.sql"),false);
 assert.equal(allowedPath(".github/workflows/ci.yml"),false);
 assert.equal(allowedPath("package.json"),false);
 assert.equal(allowedPath(".env"),false);
 assert.equal(allowedPath("../secrets.txt"),false);
 assert.equal(allowedPath("/public/app.js"),false);
});
test("self-improvement rejects malformed, empty and oversized patches",()=>{
 assert.equal(parseChanges("not json"),null);
 assert.equal(parseChanges(JSON.stringify({changes:[]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"public/styles.css",content:"x".repeat(120001)}]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:Array.from({length:6},(_,i)=>({path:"public/"+i+".js",content:"x"}))})),null);
});
test("self-improvement accepts a bounded set of unique safe file changes",()=>{
 const patch=parseChanges(JSON.stringify({summary:"Fix a UI issue",changes:[{path:"public/styles.css",content:"console.log('fixed')"}]}));
 assert.equal(patch.summary,"Fix a UI issue");
 assert.deepEqual(patch.changes.map(x=>x.path),["public/styles.css"]);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"public/styles.css",content:"x"},{path:"public/styles.css",content:"y"}]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"functions/api/auth/github.js",content:"bad"}]})),null);
});


import {onRequestPost} from "./self-improve.js";
import {sign} from "../../lib/security.js";

test("authenticated self-improvement creates a CI-gated PR without touching main",async()=>{
 const originalFetch=globalThis.fetch;
 const secret="test-session-secret";
 const sessionId="test-session-id";
 const calls=[];
 let blobNumber=0;
 globalThis.fetch=async(url,options={})=>{
  const u=new URL(url),method=options.method||"GET";
  calls.push({url:u.pathname+u.search,method,body:options.body?JSON.parse(options.body):null});
  let data={};
  if(u.pathname==="/repos/PopcornParty/jarvis"&&method==="GET")data={default_branch:"main"};
  else if(u.pathname==="/repos/PopcornParty/jarvis/pulls"&&u.searchParams.get("state")==="open")data=[];
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/ref/heads/main")data={object:{sha:"base-sha"}};
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/trees/base-sha")data={sha:"tree-sha",truncated:false,tree:[{type:"blob",path:"functions/lib/agents.js",size:500}]};
  else if(u.pathname==="/repos/PopcornParty/jarvis/contents/functions/lib/agents.js")data={type:"file",sha:"file-sha",content:btoa("export const original = true;")};
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/refs"&&method==="POST")data={ref:options.body};
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/blobs"&&method==="POST")data={sha:"blob-"+(++blobNumber)};
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/trees"&&method==="POST")data={sha:"new-tree"};
  else if(u.pathname==="/repos/PopcornParty/jarvis/git/commits"&&method==="POST")data={sha:"new-commit"};
  else if(u.pathname.includes("/git/refs/heads/")&&method==="PATCH")data={ref:"updated"};
  else if(u.pathname==="/repos/PopcornParty/jarvis/pulls"&&method==="POST")data={html_url:"https://github.com/PopcornParty/jarvis/pull/999",number:999};
  else return Response.json({message:"Unexpected mocked GitHub request: "+method+" "+u.pathname}, {status:404});
  return Response.json(data);
 };
 try{
  const signature=await sign(sessionId,secret);
  const request=new Request("https://jarvis.example/api/github/self-improve",{method:"POST",headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"Content-Type":"application/json"},body:JSON.stringify({repo:"PopcornParty/jarvis",goal:"Fix the specialist agent routing and improve tests."})});
  const env={
   JARVIS_SESSION_SECRET:secret,
   DB:{prepare(){return {bind(){return {first:async()=>({id:sessionId,access_token:"mock-token",github_login:"PopcornParty",expires_at:Date.now()+60000})}}}}},
   AI:{async run(_model,options){const prompt=options.messages.map(m=>m.content).join("\n");return {response:prompt.includes("repository investigator")?JSON.stringify({paths:["functions/lib/agents.js"]}):JSON.stringify({summary:"Improve agent routing",changes:[{path:"functions/lib/agents.js",content:"export const improved = true;"}]})}}}
  };
  const response=await onRequestPost({request,env});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.number,999);
  assert.match(data.pull_request,/pull\/999$/);
  assert.ok(calls.some(x=>x.url==="/repos/PopcornParty/jarvis/git/refs"&&x.method==="POST"));
  const pull=calls.find(x=>x.url==="/repos/PopcornParty/jarvis/pulls");
  assert.equal(pull.body.draft,false);
  assert.equal(pull.body.base,"main");
  assert.match(pull.body.body,/automatically merges/i);
  assert.ok(calls.every(x=>!x.url.includes("/git/refs/heads/main")||x.method==="GET"));
 }finally{globalThis.fetch=originalFetch;}
});

test("self-improvement refuses unauthorised requests before calling GitHub or AI",async()=>{
 let aiCalls=0,fetchCalls=0;
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>{fetchCalls++;return Response.json({});};
 try{
  const request=new Request("https://jarvis.example/api/github/self-improve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({goal:"Improve code safely."})});
  const response=await onRequestPost({request,env:{AI:{async run(){aiCalls++;return {response:"{}"}}}}});
  assert.equal(response.status,401);
  assert.equal(aiCalls,0);
  assert.equal(fetchCalls,0);
 }finally{globalThis.fetch=originalFetch;}
});


test("self-improvement deletes its temporary branch when a later GitHub step fails",async()=>{
 const originalFetch=globalThis.fetch,secret="test-session-secret",sessionId="test-session-id";
 const calls=[];globalThis.fetch=async(url,options={})=>{
  const u=new URL(url),method=options.method||"GET";calls.push({path:u.pathname,method});
  if(u.pathname==="/repos/PopcornParty/jarvis"&&method==="GET")return Response.json({default_branch:"main"});
  if(u.pathname==="/repos/PopcornParty/jarvis/pulls"&&method==="GET")return Response.json([]);
  if(u.pathname==="/repos/PopcornParty/jarvis/git/ref/heads/main")return Response.json({object:{sha:"base-sha"}});
  if(u.pathname==="/repos/PopcornParty/jarvis/git/trees/base-sha")return Response.json({sha:"tree-sha",truncated:false,tree:[{type:"blob",path:"functions/lib/agents.js",size:500}]});
  if(u.pathname==="/repos/PopcornParty/jarvis/contents/functions/lib/agents.js")return Response.json({type:"file",sha:"file-sha",content:btoa("export const original = true;")});
  if(u.pathname==="/repos/PopcornParty/jarvis/git/refs"&&method==="POST")return Response.json({ref:"created"});
  if(u.pathname==="/repos/PopcornParty/jarvis/git/blobs"&&method==="POST")return Response.json({message:"simulated blob failure"},{status:500});
  if(u.pathname==="/repos/PopcornParty/jarvis/git/refs/heads/jarvis%2Fself-improve-test"&&method==="DELETE")return new Response(null,{status:204});
  if(u.pathname.startsWith("/repos/PopcornParty/jarvis/git/refs/heads/")&&method==="DELETE")return new Response(null,{status:204});
  return Response.json({message:"Unexpected mocked request "+method+" "+u.pathname},{status:404});
 };
 try{
  const signature=await sign(sessionId,secret);
  const request=new Request("https://jarvis.example/api/github/self-improve",{method:"POST",headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"Content-Type":"application/json"},body:JSON.stringify({repo:"PopcornParty/jarvis",goal:"Fix the specialist agent routing and improve tests."})});
  const env={JARVIS_SESSION_SECRET:secret,DB:{prepare(){return {bind(){return {first:async()=>({id:sessionId,access_token:"mock-token",github_login:"PopcornParty",expires_at:Date.now()+60000})}}}}},AI:{async run(_model,options){const prompt=options.messages.map(m=>m.content).join("\\n");return {response:prompt.includes("repository investigator")?JSON.stringify({paths:["functions/lib/agents.js"]}):JSON.stringify({summary:"Improve agent routing",changes:[{path:"functions/lib/agents.js",content:"export const improved = true;"}]})}}}};
  const response=await onRequestPost({request,env});
  assert.equal(response.status,502);
  assert.ok(calls.some(x=>x.method==="DELETE"&&x.path.startsWith("/repos/PopcornParty/jarvis/git/refs/heads/")));
 }finally{globalThis.fetch=originalFetch;}
});


test("recursive research team creates, runs and logs child and grandchild agents",async()=>{
 const {runRecursiveAgents}=await import("./self-improve.js");
 const events=[];let planningCalls=0,childCalls=0;
 const result=await runRecursiveAgents({
  parents:[{role:"Code Auditor",report:"Found an API contract issue.",status:"completed"}],
  repoMap:"functions/lib/agents.js",codeContext:"export const example = true;",
  maxAgents:8,maxDepth:3,
  onProgress:(stage,message,extra={})=>events.push({stage,message,...extra}),
  modelCall:async(messages)=>{
   const system=messages[0]?.content||"";
   if(system.includes("delegation supervisor")){
    planningCalls++;
    const tasks=planningCalls===1?[{role:"contract-reviewer",guidance:"Review API compatibility and boundary cases.",task:"Check compatibility for the public chat response.",success:"List contract risks."}]:
     planningCalls===2?[{role:"regression-test-designer",guidance:"Design tests for the API compatibility findings.",task:"Create regression tests for the response contract.",success:"Give test inputs and expected results."}]:[];
    return JSON.stringify({tasks});
   }
   if(system.includes("newly spawned")){
    childCalls++;
    return "Independent findings from child "+childCalls;
   }
   throw Error("Unexpected agent stage: "+system.slice(0,80));
  }
 });
 assert.equal(result.agents.length,3,JSON.stringify({agents:result.agents,reports:result.reports,planningCalls,childCalls,events}));
 assert.equal(result.reports.length,2);
 assert.equal(result.agents[1].parent,"parent-1");
 assert.equal(result.agents[2].parent,"child-2");
 assert.equal(result.agents[2].depth,2);
 assert.ok(result.agents.every(agent=>agent.status==="completed"));
 assert.equal(planningCalls,2);
 assert.equal(childCalls,2);
 assert.equal(events.filter(event=>event.stage==="agent-start").length,2);
 assert.equal(events.filter(event=>event.stage==="agent-complete").length,2);
});

test("recursive research team respects total agent and generation limits",async()=>{
 const {runRecursiveAgents}=await import("./self-improve.js");
 let calls=0;
 const result=await runRecursiveAgents({
  parents:[{role:"Auditor",report:"Many findings."},{role:"Teacher",report:"More findings."}],
  maxAgents:3,maxDepth:3,
  modelCall:async messages=>{
   if((messages[0]?.content||"").includes("delegation supervisor")){
    calls++;
    return JSON.stringify({tasks:[
     {role:"specialist-a",guidance:"Investigate a separate bounded issue.",task:"Investigate distinct issue A."},
     {role:"specialist-b",guidance:"Investigate another bounded issue.",task:"Investigate distinct issue B."}
    ]});
   }
   return "Completed child investigation.";
  }
 });
 assert.equal(result.agents.length,3);
 assert.equal(result.reports.length,1);
 assert.equal(calls,2);
});
