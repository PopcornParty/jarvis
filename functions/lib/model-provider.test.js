import test from "node:test";
import assert from "node:assert/strict";
import {getModelProvider,hasExternalModel} from "./model-provider.js";

test("JARVIS never requires external provider secrets",()=>{
 assert.equal(hasExternalModel({}),false);
 assert.equal(hasExternalModel({JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"secret",JARVIS_OPENAI_MODEL:"model"}),false);
});

test("quota-free mode never calls a configured Cloudflare AI binding",()=>{
 let calls=0;
 const AI={async run(){calls++;throw Error("AI must not be called");}};
 const provider=getModelProvider({AI,JARVIS_OPENAI_BASE_URL:"https://api.example.com/v1",JARVIS_OPENAI_API_KEY:"secret",JARVIS_OPENAI_MODEL:"model"});
 assert.equal(provider.provider,"deterministic-core");
 assert.equal(provider.AI,null);
 assert.equal(provider.quotaFree,true);
 assert.equal(calls,0);
});

test("missing AI bindings still select the deterministic core",()=>{
 const provider=getModelProvider({});
 assert.equal(provider.provider,"deterministic-core");
 assert.equal(provider.AI,null);
 assert.equal(provider.quotaFree,true);
});
