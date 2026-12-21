import {runCoreEngine} from "../functions/lib/core-engine.js";
import {evaluateImprovementCycle,assignSpecialistChecks} from "../functions/lib/improvement-cycle.js";

const OWNER="popcornparty";
const WINDOW=30*24*60*60*1000;
const BENCHMARK=[
 ["greeting","Hello","greeting"],
 ["addition","What is 17 + 25?","calculation","42"],
 ["precedence","Calculate 2 + 3 * 4","calculation","14"],
 ["brackets","(8 + 2) * 3","calculation","30"],
 ["percentage","What is 25% of 80?","percentage","20"],
 ["square-root","square root of 81","square-root","9"],
 ["planning","Make a plan to organise a project","planning"],
 ["unsupported-honesty","Explain quantum field theory","unsupported"]
];
async function ensureTables(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_improvement_runs (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,protocol_version INTEGER NOT NULL,metrics_json TEXT NOT NULL,decision_json TEXT NOT NULL,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_improvement_runs_owner_idx ON jarvis_improvement_runs(github_login,device_id,created_at)").run();
}
function benchmark(){
 return BENCHMARK.map(([id,input,intent,contains])=>{
  const out=runCoreEngine(input);
  return {id,passed:out.intent===intent&&(!contains||out.reply.includes(contains)),expectedIntent:intent,actualIntent:out.intent};
 });
}
export async function runScheduledCycle(env,now=Date.now()){
 if(!env.DB)throw Error("D1 binding DB is required");
 await ensureTables(env.DB);
 const since=now-WINDOW;
 const owners=await env.DB.prepare("SELECT github_login,device_id FROM agent_specialists WHERE github_login=? UNION SELECT github_login,device_id FROM agent_feedback WHERE github_login=? AND created_at>=? LIMIT 100").bind(OWNER,OWNER,since).all();
 const targets=owners.results||[];
 const results=[];
 for(const target of targets){
  if(String(target.github_login||"").toLowerCase()!==OWNER||!/^[a-f0-9-]{16,64}$/i.test(target.device_id||""))continue;
  const [feedbackRows,previous]=await Promise.all([
   env.DB.prepare("SELECT rating FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 500").bind(OWNER,target.device_id,since).all(),
   env.DB.prepare("SELECT metrics_json FROM jarvis_improvement_runs WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 1").bind(OWNER,target.device_id).first()
  ]);
  const cases=benchmark(),prior=previous?.metrics_json?JSON.parse(previous.metrics_json):null;
  const cycle=evaluateImprovementCycle({feedback:feedbackRows.results||[],benchmark:cases,previous:prior});
  const checks=assignSpecialistChecks({intent:"research self-improvement",changedFiles:["functions/api","functions/lib","public/app.js","migrations"]});
  const metrics={...cycle.metrics,benchmark:cases,scheduled:true};
  const decision={...cycle.decision,codeChangesAllowed:false};
  await env.DB.prepare("INSERT INTO jarvis_improvement_runs (id,github_login,device_id,protocol_version,metrics_json,decision_json,created_at) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),OWNER,target.device_id,1,JSON.stringify(metrics),JSON.stringify(decision),now).run();
  results.push({deviceId:target.device_id,benchmarkPassed:cycle.metrics.benchmarkPassed,benchmarkCases:cycle.metrics.benchmarkCases,feedbackCount:cycle.metrics.feedbackCount,rolesAssigned:checks.filter(x=>x.status==="assigned").length,promotion:decision.promotion});
 }
 return {ok:true,scheduled:true,processed:results.length,results};
}
export default {
 async scheduled(controller,env,ctx){
  ctx.waitUntil(runScheduledCycle(env).catch(error=>console.error("[JARVIS scheduled improvement cycle]",error?.message||error)));
 }
};
