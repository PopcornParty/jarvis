import test from "node:test";
import assert from "node:assert/strict";
import {allowedPath,parseChanges} from "./self-improve.js";

test("self-improvement only accepts safe source files",()=>{
 assert.equal(allowedPath("public/app.js"),true);
 assert.equal(allowedPath("functions/lib/agents.js"),true);
 assert.equal(allowedPath("functions/api/chat.js"),false);
 assert.equal(allowedPath("functions/lib/agents.js"),true);
 assert.equal(allowedPath("functions/lib/identity.js"),false);
 assert.equal(allowedPath("functions/api/auth/callback.js"),false);
 assert.equal(allowedPath("functions/api/github/change.js"),false);
 assert.equal(allowedPath("functions/lib/security.js"),false);
 assert.equal(allowedPath("migrations/0005.sql"),false);
 assert.equal(allowedPath(".github/workflows/ci.yml"),false);
 assert.equal(allowedPath("../secrets.txt"),false);
 assert.equal(allowedPath("/public/app.js"),false);
});
test("self-improvement rejects malformed, empty and oversized patches",()=>{
 assert.equal(parseChanges("not json"),null);
 assert.equal(parseChanges(JSON.stringify({changes:[]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"public/app.js",content:"x".repeat(120001)}]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:Array.from({length:4},(_,i)=>({path:"public/"+i+".js",content:"x"}))})),null);
});
test("self-improvement accepts a bounded set of unique safe file changes",()=>{
 const patch=parseChanges(JSON.stringify({summary:"Fix a UI issue",changes:[{path:"public/app.js",content:"console.log('fixed')"}]}));
 assert.equal(patch.summary,"Fix a UI issue");
 assert.deepEqual(patch.changes.map(x=>x.path),["public/app.js"]);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"public/app.js",content:"x"},{path:"public/app.js",content:"y"}]})),null);
 assert.equal(parseChanges(JSON.stringify({changes:[{path:"functions/api/auth/github.js",content:"bad"}]})),null);
});
