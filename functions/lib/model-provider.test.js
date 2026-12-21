import test from "node:test";
import assert from "node:assert/strict";
import {getModelProvider,hasExternalModel} from "./model-provider.js";

test("external provider requires all three configuration values",()=>{
 assert.equal(hasExternalModel({}),false);
 assert.equal(hasExternalModel({JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"secret"}),false);
 assert.equal(hasExternalModel({JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"secret",JARVIS_OPENAI_MODEL:"model"}),true);
});

test("configured independent provider takes priority over Cloudflare AI",async()=>{
 const original=globalThis.fetch;
 let request;
 globalThis.fetch=async(url,options)=>{request={url,options};return new Response(JSON.stringify({choices:[{message:{content:"Model is online."}}]}),{status:200,headers:{"Content-Type":"application/json"}})};
 try{
  const env={AI:{async run(){throw Error("Cloudflare should not be called");}},JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1/",JARVIS_OPENAI_API_KEY:"secret-test-key",JARVIS_OPENAI_MODEL:"test-model"};
  const provider=getModelProvider(env);
  assert.equal(provider.provider,"openai-compatible");
  const result=await provider.AI.run("ignored-cloudflare-model",{messages:[{role:"user",content:"Hello"}],max_tokens:42,temperature:0.3});
  assert.equal(result.response,"Model is online.");
  assert.equal(request.url,"https://api.example.com/v1/chat/completions");
  assert.equal(request.options.headers.Authorization,"Bearer secret-test-key");
  const payload=JSON.parse(request.options.body);
  assert.equal(payload.model,"test-model");
  assert.equal(payload.max_tokens,42);
 }finally{globalThis.fetch=original;}
});

test("invalid non-HTTPS provider endpoints are rejected before network access",async()=>{
 const provider=getModelProvider({JARVIS_OPENAI_BASE_URL:"http://example.com/v1",JARVIS_OPENAI_API_KEY:"secret",JARVIS_OPENAI_MODEL:"model"});
 await assert.rejects(()=>provider.AI.run("x",{messages:[]}),/clean HTTPS endpoint/);
});

test("Cloudflare remains the fallback when no independent provider is configured",()=>{
 const AI={run(){}};
 assert.equal(getModelProvider({AI}).AI,AI);
 assert.equal(getModelProvider({}).provider,"none");
});

test("external provider normalises structured message content",async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:[{type:"text",text:"Structured "},{type:"text",text:"answer."}]}}]}),{status:200});
 try{
  const provider=getModelProvider({JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"secret",JARVIS_OPENAI_MODEL:"model"});
  const result=await provider.AI.run("ignored",{messages:[]});
  assert.equal(result.response,"Structured answer.");
 }finally{globalThis.fetch=original;}
});
