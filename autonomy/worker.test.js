import test from "node:test";
import assert from "node:assert/strict";
import {runScheduledCycle} from "./worker.js";

function mockDb(){
 const inserts=[];
 const db={prepare(sql){return {args:[],bind(...args){this.args=args;return this;},async run(){if(sql.includes("INSERT INTO jarvis_improvement_runs"))inserts.push(this.args);return {success:true};},async all(){if(sql.includes("SELECT DISTINCT github_login"))return {results:[{github_login:"popcornparty",device_id:"12345678-1234-1234-1234-123456789abc"}]};if(sql.includes("SELECT rating FROM agent_feedback"))return {results:[{rating:"helpful"},{rating:"needs_work"}]};return {results:[]};},async first(){if(sql.includes("SELECT metrics_json"))return null;return null;}};}};
 return {db,inserts};
}
test("scheduled cycle records benchmark and feedback evidence without code changes",async()=>{
 const {db,inserts}=mockDb();
 const result=await runScheduledCycle({DB:db},1700000000000);
 assert.equal(result.processed,1);
 assert.equal(result.results[0].benchmarkCases,8);
 assert.equal(result.results[0].rolesAssigned,15);
 assert.equal(inserts.length,1);
 const metrics=JSON.parse(inserts[0][4]),decision=JSON.parse(inserts[0][5]);
 assert.equal(metrics.scheduled,true);
 assert.equal(decision.codeChangesAllowed,false);
});
test("scheduled cycle rejects missing database binding",async()=>{
 await assert.rejects(()=>runScheduledCycle({}),/D1 binding DB is required/);
});
