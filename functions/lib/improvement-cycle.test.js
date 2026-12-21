import test from "node:test";
import assert from "node:assert/strict";
import {evaluateImprovementCycle,assignSpecialistChecks,IMPROVEMENT_ROLES,CYCLE_STAGES,summarizeSkillBenchmarks,compareSkillBenchmarks,runSpecialistChecks,evaluateRuntimeEvidence} from "./improvement-cycle.js";

test("cycle blocks promotion without sufficient evidence",()=>{
 const result=evaluateImprovementCycle();
 assert.equal(result.decision.promotion,"blocked");
 assert.equal(result.decision.codeChangesAllowed,false);
 assert.ok(result.investigations.some(x=>x.area==="evaluation-coverage"));
});

test("feedback alone never authorises code changes",()=>{
 const feedback=Array.from({length:10},()=>({rating:"helpful"}));
 const result=evaluateImprovementCycle({feedback});
 assert.equal(result.decision.codeChangesAllowed,false);
 assert.equal(result.decision.promotion,"blocked");
});

test("regressions block promotion and trigger meta review",()=>{
 const benchmark=Array.from({length:8},(_,i)=>({passed:i<7}));
 const result=evaluateImprovementCycle({benchmark,previous:{benchmarkPassRate:1}});
 assert.equal(result.decision.promotion,"blocked");
 assert.equal(result.metrics.trend,"regressing");
 assert.equal(result.meta.mustReviewEvaluator,true);
});

test("clean benchmark with baseline is eligible only for reviewed promotion",()=>{
 const benchmark=Array.from({length:8},()=>({passed:true}));
 const result=evaluateImprovementCycle({benchmark,previous:{benchmarkPassRate:0.875}});
 assert.equal(result.decision.promotion,"eligible-for-reviewed-promotion");
 assert.equal(result.decision.codeChangesAllowed,false);
});

test("specialist registry covers every configured role",()=>{
 assert.equal(IMPROVEMENT_ROLES.length,15);
 assert.equal(new Set(IMPROVEMENT_ROLES).size,15);
 assert.equal(CYCLE_STAGES.at(-1),"meta-evaluate");
});

test("specialist checks always include critical reviewers and select relevant specialists",()=>{
 const checks=assignSpecialistChecks({intent:"research",changedFiles:["functions/api/chat.js","public/index.html","migrations/0007.sql"]});
 for(const role of ["architect","critic","security-reviewer","test-engineer","fact-checker","user-advocate","research-analyst","accessibility-reviewer","data-engineer","api-integrator"]) {
  assert.equal(checks.find(x=>x.role===role).status,"assigned",role);
 }
});

test("first clean run cannot qualify without a comparison baseline",()=>{
 const benchmark=Array.from({length:8},()=>({passed:true}));
 const result=evaluateImprovementCycle({benchmark});
 assert.equal(result.metrics.trend,"unknown");
 assert.equal(result.decision.promotion,"blocked");
 assert.ok(result.investigations.some(x=>x.area==="baseline"));
});

test("skill benchmark scores are attributable and compared against prior cycles",()=>{
 const cases=[{id:"addition",passed:true},{id:"precedence",passed:false},{id:"brackets",passed:true},{id:"planning",passed:true},{id:"greeting",passed:true}];
 const current=summarizeSkillBenchmarks(cases);
 assert.deepEqual(current.find(x=>x.skill==="calculations"),{skill:"calculations",cases:3,passed:2,failed:1,passRate:2/3});
 const compared=compareSkillBenchmarks(current,[{skill:"calculations",passRate:1},{skill:"planning",passRate:0.5}]);
 assert.equal(compared.find(x=>x.skill==="calculations").trend,"regressing");
 assert.equal(compared.find(x=>x.skill==="planning").trend,"improving");
 assert.equal(compared.find(x=>x.skill==="conversation").trend,"unknown");
});

test("specialist checks execute and report evidence instead of claiming assigned agents",()=>{
 const checks=runSpecialistChecks({
  intent:"research self-improvement",
  changedFiles:["functions/api","functions/lib","public/app.js","migrations"],
  benchmark:Array.from({length:8},()=>({passed:true})),
  feedback:[{rating:"helpful"}],
  safeguards:{ownerScoped:true,codeChangesDisabled:true}
 });
 assert.equal(checks.length,15);
 assert.ok(checks.every(x=>x.executed===true));
 assert.equal(checks.find(x=>x.role==="security-reviewer").status,"passed");
 assert.equal(checks.find(x=>x.role==="test-engineer").status,"passed");
 assert.equal(checks.find(x=>x.role==="research-analyst").status,"blocked");
 assert.equal(checks.find(x=>x.role==="performance-engineer").status,"blocked");
 assert.equal(checks.find(x=>x.role==="devops-engineer").status,"blocked");
 assert.ok(checks.every(x=>typeof x.evidence==="string"&&x.evidence.length>0));
});
test("specialist checks block test and critic roles when benchmarks fail",()=>{
 const checks=runSpecialistChecks({intent:"unknown",changedFiles:["functions/api"],benchmark:[{passed:false}],safeguards:{ownerScoped:true,codeChangesDisabled:true}});
 assert.equal(checks.find(x=>x.role==="critic").status,"blocked");
 assert.equal(checks.find(x=>x.role==="test-engineer").status,"blocked");
});

test("runtime evidence checks real database tables and feedback schema",()=>{
 const ready=evaluateRuntimeEvidence({tables:["agent_feedback","agent_specialists","jarvis_improvement_runs","jarvis_skill_learning"],feedbackColumns:["id","rating","skill"]});
 assert.equal(ready.ready,true);
 assert.deepEqual(ready.missingTables,[]);
 assert.equal(ready.feedbackSkillColumn,true);
 const missing=evaluateRuntimeEvidence({tables:["agent_feedback"],feedbackColumns:["rating"]});
 assert.equal(missing.ready,false);
 assert.deepEqual(missing.missingTables,["agent_specialists","jarvis_improvement_runs","jarvis_skill_learning"]);
});
