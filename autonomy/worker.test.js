import test from "node:test";
import assert from "node:assert/strict";
import {runScheduledCycle} from "./worker.js";

function mockDb(){
 const inserts=[];
 const db={prepare(sql){return {args:[],bind(...args){this.args=args;return this;},async run(){if(sql.includes("INSERT INTO jarvis_improvement_runs"))inserts.push(this.args);if(sql.includes("INSERT INTO jarvis_skill_learning"))inserts.push(["skill",...this.args]);return {success:true};},async all(){if(sql.includes("sqlite_master"))return {results:["agent_feedback","agent_specialists","jarvis_improvement_runs","jarvis_skill_learning","jarvis_runtime_events"].map(name=>({name}))};if(sql.includes("PRAGMA table_info(agent_feedback)"))return {results:[{name:"rating"},{name:"skill"}]};if(sql.includes("FROM agent_specialists WHERE"))return {results:[{github_login:"popcornparty",device_id:"12345678-1234-1234-1234-123456789abc"}]};if(sql.includes("SELECT rating FROM agent_feedback"))return {results:[{rating:"helpful"},{rating:"needs_work"}]};if(sql.includes("GROUP BY skill"))return {results:[{skill:"coding",helpful:1,needs_work:2}]};if(sql.includes("GROUP BY event_type"))return {results:[{event_type:"timeout",total:4},{event_type:"network_error",total:1}]};return {results:[]};},async first(){if(sql.includes("SELECT metrics_json"))return null;return null;}};}};
 return {db,inserts};
}
test("scheduled cycle records benchmark and feedback evidence without code changes",async()=>{
 const {db,inserts}=mockDb();
 const result=await runScheduledCycle({DB:db},1700000000000);
 assert.equal(result.processed,1);
 assert.equal(result.results[0].benchmarkCases,13);assert.equal(result.results[0].benchmarkPassed,13,"all fixed core benchmark cases should pass");
 assert.equal(result.results[0].rolesAssigned,15);
 assert.equal(inserts.length,2);assert.equal(inserts[0][0],"skill");assert.match(inserts[0][6],/Needs-work ratings are higher/);
 const runInsert=inserts.find(x=>x.length===7);const metrics=JSON.parse(runInsert[4]),decision=JSON.parse(runInsert[5]);
 assert.equal(metrics.scheduled,true);assert.equal(metrics.runtimeEvidence.ready,true);assert.equal(metrics.runtimeIncidents.total,5);assert.equal(metrics.runtimeIncidents.byType.timeout,4);assert.match(metrics.runtimeIncidents.lesson,/Timeouts are the most common/);assert.equal(metrics.skillBenchmarks.length,4);assert.equal(metrics.skillBenchmarks.find(x=>x.skill==="calculations").cases,8);
 assert.equal(decision.codeChangesAllowed,false);
});
test("scheduled cycle rejects missing database binding",async()=>{
 await assert.rejects(()=>runScheduledCycle({}),/D1 binding DB is required/);
});
