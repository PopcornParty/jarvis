import test from "node:test";
import assert from "node:assert/strict";
import {onRequestGet} from "./health.js";

test("health reports healthy only when core probes and D1 query pass",async()=>{
 const response=await onRequestGet({env:{DB:{prepare(sql){assert.equal(sql,"SELECT 1 AS ok");return {async first(){return {ok:1}}}}}}});
 const body=await response.json();
 assert.equal(response.status,200);
 assert.equal(body.status,"ok");
 assert.equal(body.diagnostics.database,"reachable");
 assert.equal(body.diagnostics.coreReady,true);
 assert.equal(body.capabilities.webResearch,false);
 assert.equal(body.capabilities.voiceInput,false);
 assert.equal(body.capabilities.voiceOutput,false);
 assert.equal(body.configuration.searchProvider,"none");
 assert.equal(body.diagnostics.coreProbes.length,3);
});
test("health reports degraded when database is missing",async()=>{
 const response=await onRequestGet({env:{}});
 const body=await response.json();
 assert.equal(response.status,503);
 assert.equal(body.status,"degraded");
 assert.equal(body.diagnostics.database,"unavailable");
 assert.equal(body.capabilities.persistentMemory,false);
});
test("health reports degraded when D1 query fails",async()=>{
 const response=await onRequestGet({env:{DB:{prepare(){return {async first(){throw new Error("offline")}}}}}});
 const body=await response.json();
 assert.equal(response.status,503);
 assert.equal(body.status,"degraded");
 assert.equal(body.diagnostics.database,"error");
 assert.equal(body.diagnostics.databaseError,"offline");
});
