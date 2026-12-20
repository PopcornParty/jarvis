import test from "node:test";
import assert from "node:assert/strict";
import { getKnowledgeCatalog, retrieveKnowledge } from "./knowledge.js";

test("knowledge catalog contains broad operational disciplines",()=>{
 const ids=getKnowledgeCatalog().map(item=>item.id);
 for(const id of ["core-reasoning","software-engineering","debugging","web-and-research","testing-quality","security-privacy","data-and-mathematics","api-and-integration","communication","agent-orchestration","learning-and-improvement","truth-and-capability"]) assert.ok(ids.includes(id),id);
});
test("retrieval selects relevant coding guidance and baseline principles",()=>{
 const result=retrieveKnowledge("debug a JavaScript API error and write regression tests");
 assert.match(result,/DEBUGGING/);
 assert.match(result,/TESTING AND QUALITY/);
 assert.match(result,/CORE REASONING/);
 assert.match(result,/TRUTHFULNESS AND CAPABILITY/);
});
test("retrieval is bounded and always returns baseline principles",()=>{
 const result=retrieveKnowledge("unrelated phrase",{limit:1,maxChars:5000});
 assert.ok(result.length<=5000);
 assert.match(result,/CORE REASONING/);
 assert.match(result,/TRUTHFULNESS AND CAPABILITY/);
});
