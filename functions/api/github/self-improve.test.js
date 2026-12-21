import test from "node:test";
import assert from "node:assert/strict";
import {allowedPath,parseChanges,isQuotaError,model} from "./self-improve.js";

test("self-improvement recognises provider-wide exhausted AI quota errors",()=>{
 assert.equal(isQuotaError(Object.assign(new Error("CLOUDFLARE_AI_QUOTA_EXHAUSTED"),{code:"AI_QUOTA_EXHAUSTED"})),true);
 assert.equal(isQuotaError(new Error("You used up your daily free allocation of neurons.")),true);
 assert.equal(isQuotaError(new Error("Workers AI request timed out")),false);
 assert.equal(isQuotaError(new Error("Invalid model response")),false);
});
test("self-improvement refuses model execution in quota-free mode",async()=>{
 let calls=0;
 await assert.rejects(()=>model({AI:{async run(){calls++;return {response:"must not run"};}}},[{role:"user",content:"test"}],100,"@cf/qwen/qwen2.5-coder-32b-instruct"),/No language-model provider is configured/);
 assert.equal(calls,0);
});
test("self-improvement accepts application and test source but blocks security and deployment files",()=>{
 assert.equal(allowedPath("public/app.js"),false);
 assert.equal(allowedPath("public/index.html"),false);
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

test("authenticated self-improvement is safely disabled without quota-based inference",async()=>{
 const originalFetch=globalThis.fetch;
 const secret="test-session-secret",sessionId="test-session-id";
 let fetchCalls=0,aiCalls=0;
 globalThis.fetch=async()=>{fetchCalls++;return Response.json({});};
 try{
  const signature=await sign(sessionId,secret);
  const request=new Request("https://jarvis.example/api/github/self-improve",{method:"POST",headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"Content-Type":"application/json"},body:JSON.stringify({repo:"PopcornParty/jarvis",goal:"Fix the specialist agent routing and improve tests."})});
  const env={JARVIS_SESSION_SECRET:secret,DB:{prepare(){return {bind(){return {first:async()=>({id:sessionId,access_token:"mock-token",github_login:"PopcornParty",expires_at:Date.now()+60000})}}}}},AI:{async run(){aiCalls++;return {response:"must not run"};}}};
  const response=await onRequestPost({request,env});
  const data=await response.json();
  assert.equal(response.status,503);
  assert.match(data.error,/quota-free deterministic mode|language-model provider/i);
  assert.equal(fetchCalls,0);
  assert.equal(aiCalls,0);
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


test("self-improvement does not create a temporary branch when inference is disabled",async()=>{
 const originalFetch=globalThis.fetch,secret="test-session-secret",sessionId="test-session-id";
 let fetchCalls=0;
 globalThis.fetch=async()=>{fetchCalls++;return Response.json({});};
 try{
  const signature=await sign(sessionId,secret);
  const request=new Request("https://jarvis.example/api/github/self-improve",{method:"POST",headers:{Cookie:"jarvis_session="+sessionId+"."+signature,"Content-Type":"application/json"},body:JSON.stringify({repo:"PopcornParty/jarvis",goal:"Fix the specialist agent routing and improve tests."})});
  const env={JARVIS_SESSION_SECRET:secret,DB:{prepare(){return {bind(){return {first:async()=>({id:sessionId,access_token:"mock-token",github_login:"PopcornParty",expires_at:Date.now()+60000})}}}}}};
  const response=await onRequestPost({request,env});
  assert.equal(response.status,503);
  assert.equal(fetchCalls,0);
 }finally{globalThis.fetch=originalFetch;}
});
