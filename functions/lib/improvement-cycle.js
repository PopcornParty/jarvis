// JARVIS Improvement Cycle v1
// Deterministic governance for evidence-led improvement. This module does not
// pretend to be an LLM, generate code, or certify quality without evidence.
export const IMPROVEMENT_ROLES = Object.freeze([
  "architect","domain-expert","implementation-specialist","research-analyst",
  "critic","security-reviewer","test-engineer","user-advocate","fact-checker",
  "performance-engineer","accessibility-reviewer","data-engineer","api-integrator",
  "documentation-writer","devops-engineer"
]);

export const CYCLE_STAGES = Object.freeze([
  "observe","evaluate","attribute","curate","hypothesise","change",
  "validate","promote","monitor","meta-evaluate"
]);

const count = (items,predicate) => items.filter(predicate).length;

/**
 * Build a conservative, auditable improvement decision from measured evidence.
 * Inputs are expected to be scoped to one owner/device and one evaluation window.
 * Feedback alone can open an investigation, never authorise a code change.
 */
export function evaluateImprovementCycle({
  feedback = [],
  benchmark = [],
  previous = null,
  minimumFeedback = 5,
  minimumBenchmarkCases = 8
} = {}) {
  const validFeedback = feedback.filter(x => x && ["helpful","needs_work"].includes(x.rating));
  const helpful = count(validFeedback,x => x.rating === "helpful");
  const needsWork = validFeedback.length - helpful;
  const feedbackRate = validFeedback.length ? helpful / validFeedback.length : null;
  const validCases = benchmark.filter(x => x && typeof x.passed === "boolean");
  const passed = count(validCases,x => x.passed);
  const failed = validCases.length - passed;
  const passRate = validCases.length ? passed / validCases.length : null;
  const sufficientFeedback = validFeedback.length >= minimumFeedback;
  const sufficientBenchmark = validCases.length >= minimumBenchmarkCases;
  const previousRate = Number.isFinite(previous?.benchmarkPassRate) ? previous.benchmarkPassRate : null;
  const trend = passRate === null || previousRate === null ? "unknown"
    : passRate > previousRate ? "improving"
    : passRate < previousRate ? "regressing" : "stable";

  const hasBaseline = previousRate !== null;
  const investigations = [];
  if (!sufficientFeedback) investigations.push({
    area:"feedback-quality", priority:"normal",
    reason:"Collect at least "+minimumFeedback+" valid ratings before drawing conclusions."
  });
  else if (needsWork > helpful) investigations.push({
    area:"overall-helpfulness", priority:"high",
    reason:"Needs-work ratings exceed helpful ratings; inspect linked examples before proposing a change."
  });
  if (!hasBaseline) investigations.push({
    area:"baseline",
    priority:"normal",
    reason:"This is the first recorded benchmark. A second comparable cycle is required before promotion can be considered."
  });
  if (!sufficientBenchmark) investigations.push({
    area:"evaluation-coverage", priority:"high",
    reason:"The benchmark needs at least "+minimumBenchmarkCases+" independently checked cases."
  });
  if (failed > 0) investigations.push({
    area:"regression", priority:"critical",
    reason:failed+" benchmark case(s) failed. Block promotion and diagnose the earliest failure."
  });
  if (trend === "regressing") investigations.push({
    area:"meta-evaluation", priority:"high",
    reason:"The benchmark pass rate fell versus the previous recorded cycle; inspect evaluator drift and recent changes."
  });

  const promotion = sufficientBenchmark && failed === 0 && hasBaseline && trend !== "regressing"
    ? "eligible-for-reviewed-promotion"
    : "blocked";
  const evidenceScore = (sufficientFeedback ? 1 : 0) + (sufficientBenchmark ? 1 : 0)
    + (failed === 0 && sufficientBenchmark ? 1 : 0) + (previousRate !== null ? 1 : 0);

  return {
    protocolVersion:1,
    stages:CYCLE_STAGES,
    specialistRoles:IMPROVEMENT_ROLES,
    metrics:{
      feedbackCount:validFeedback.length,
      helpfulCount:helpful,
      needsWorkCount:needsWork,
      helpfulRate:feedbackRate,
      benchmarkCases:validCases.length,
      benchmarkPassed:passed,
      benchmarkFailed:failed,
      benchmarkPassRate:passRate,
      previousBenchmarkPassRate:previousRate,
      trend
    },
    investigations,
    decision:{
      promotion,
      evidenceScore,
      maximumEvidenceScore:4,
      codeChangesAllowed:false,
      reason:promotion === "blocked"
        ? "Insufficient or failing evidence. Do not modify production code automatically."
        : "Evidence permits a separately reviewed candidate; it does not authorise unreviewed code generation or deployment."
    },
    meta:{
      evaluatorHasBaseline:previousRate !== null,
      enoughFeedback:sufficientFeedback,
      enoughBenchmarkCoverage:sufficientBenchmark,
      mustReviewEvaluator:trend === "regressing" || (sufficientFeedback && sufficientBenchmark && feedbackRate !== null && passRate !== null && Math.abs(feedbackRate-passRate)>0.35)
    }
  };
}


/** Group deterministic benchmark outcomes into skills so progress is attributable. */
export function summarizeSkillBenchmarks(cases=[]) {
  const groups={calculations:["addition","precedence","brackets","division","negative","natural-percent","natural-square-root","division-zero"],planning:["planning"],reasoning:["unsupported-honesty"],conversation:["greeting"]};
  return Object.entries(groups).map(([skill,ids])=>{
    const selected=cases.filter(item=>ids.includes(item.id)&&typeof item.passed==="boolean");
    const passed=count(selected,item=>item.passed);
    return {skill,cases:selected.length,passed,failed:selected.length-passed,passRate:selected.length?passed/selected.length:null};
  });
}
export function compareSkillBenchmarks(current=[],previous=[]) {
 return current.map(item=>{
  const prior=previous.find(x=>x.skill===item.skill);
  const previousRate=Number.isFinite(prior?.passRate)?prior.passRate:null;
  return {...item,previousPassRate:previousRate,trend:item.passRate===null||previousRate===null?"unknown":item.passRate>previousRate?"improving":item.passRate<previousRate?"regressing":"stable"};
 });
}


/**
 * Execute deterministic specialist checks against supplied cycle evidence.
 * These are bounded software-governance checks, not autonomous AI reviewers.
 */
export function runSpecialistChecks({intent="unknown",changedFiles=[],benchmark=[],feedback=[],safeguards={}}={}){
 const files=changedFiles.map(x=>String(x).toLowerCase());
 const valid=benchmark.filter(x=>x&&typeof x.passed==="boolean");
 const failed=valid.filter(x=>!x.passed);
 const validRatings=feedback.filter(x=>x&&["helpful","needs_work"].includes(x.rating));
 const checks={
  architect:{relevant:true,pass:files.length>0,evidence:files.length+" changed-file scope item(s) supplied"},
  "domain-expert":{relevant:intent!=="unknown",pass:valid.length>0,evidence:valid.length+" executable benchmark result(s) supplied"},
  "implementation-specialist":{relevant:files.length>0,pass:valid.length>0&&failed.length===0,evidence:valid.length+" benchmark(s), "+failed.length+" failure(s)"},
  "research-analyst":{relevant:/research|compare|current|latest|source/.test(intent),pass:false,evidence:"No external source bundle supplied; research claims cannot be verified offline"},
  critic:{relevant:true,pass:failed.length===0&&valid.length>0,evidence:failed.length+" benchmark failure(s) found"},
  "security-reviewer":{relevant:true,pass:safeguards.ownerScoped===true&&safeguards.codeChangesDisabled===true,evidence:"Owner-scoped="+Boolean(safeguards.ownerScoped)+", code changes disabled="+Boolean(safeguards.codeChangesDisabled)},
  "test-engineer":{relevant:true,pass:valid.length>=8&&failed.length===0,evidence:valid.length+" benchmark cases; "+failed.length+" failed"},
  "user-advocate":{relevant:true,pass:validRatings.length>0,evidence:validRatings.length+" user rating(s); no rating is treated as proof of correctness"},
  "fact-checker":{relevant:true,pass:valid.length>0&&failed.length===0,evidence:"Checked "+valid.length+" expected-versus-actual benchmark outcomes"},
  "performance-engineer":{relevant:files.length>0,pass:false,evidence:"No timing or resource measurements supplied"},
  "accessibility-reviewer":{relevant:files.some(x=>/public|css|html|component|ui/.test(x)),pass:false,evidence:"No accessibility audit results supplied"},
  "data-engineer":{relevant:files.some(x=>/migration|database|schema|data/.test(x)),pass:safeguards.dataSchemaChecked===true,evidence:"Database schema check supplied="+Boolean(safeguards.dataSchemaChecked)},
  "api-integrator":{relevant:files.some(x=>/api|route|worker|function/.test(x)),pass:safeguards.apiContractChecked===true,evidence:"API contract check supplied="+Boolean(safeguards.apiContractChecked)},
  "documentation-writer":{relevant:files.length>0,pass:safeguards.docsPresent===true,evidence:"Documentation evidence supplied="+Boolean(safeguards.docsPresent)},
  "devops-engineer":{relevant:files.length>0,pass:safeguards.ciPassed===true,evidence:"CI success supplied="+Boolean(safeguards.ciPassed)}
 };
 return IMPROVEMENT_ROLES.map(role=>{
  const check=checks[role];
  return {role,status:!check.relevant?"not-needed":check.pass?"passed":"blocked",executed:true,evidence:check.evidence};
 });
}


/** Evaluate read-only runtime evidence collected from the live D1 database. */
export function evaluateRuntimeEvidence({tables=[],feedbackColumns=[]}={}){
 const tableSet=new Set(tables),columnSet=new Set(feedbackColumns);
 const required=["agent_feedback","agent_specialists","jarvis_improvement_runs","jarvis_skill_learning"];
 const missing=required.filter(name=>!tableSet.has(name));
 return {
  databaseReachable:true,
  requiredTables:required.map(name=>({name,present:tableSet.has(name)})),
  missingTables:missing,
  feedbackSkillColumn:columnSet.has("skill"),
  ready:missing.length===0&&columnSet.has("skill")
 };
}

/** Every role gets an explicit remit; relevance determines whether it has work. */
export function assignSpecialistChecks({intent="unknown",changedFiles=[]}={}) {
  const files = changedFiles.map(x => String(x).toLowerCase());
  const codeChange = files.length > 0;
  const dataChange = files.some(x => /migration|database|schema|data/.test(x));
  const uiChange = files.some(x => /public|css|html|component|ui/.test(x));
  const apiChange = files.some(x => /api|route|worker|function/.test(x));
  const research = /research|compare|current|latest|source/.test(intent);
  return IMPROVEMENT_ROLES.map(role => {
    const always = ["architect","critic","security-reviewer","test-engineer","fact-checker","user-advocate"];
    const relevant = always.includes(role) || (role === "implementation-specialist" && codeChange)
      || (role === "domain-expert" && intent !== "unknown")
      || (role === "research-analyst" && research)
      || (role === "performance-engineer" && codeChange)
      || (role === "accessibility-reviewer" && uiChange)
      || (role === "data-engineer" && dataChange)
      || (role === "api-integrator" && apiChange)
      || (role === "documentation-writer" && codeChange)
      || (role === "devops-engineer" && codeChange);
    return {role,status:relevant?"assigned":"not-needed",remit:role};
  });
}
