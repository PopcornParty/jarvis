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
  const groups={calculations:["addition","precedence","brackets"],planning:["planning"],reasoning:["unsupported-honesty"],conversation:["greeting"]};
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
