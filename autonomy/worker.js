import {runCoreEngine} from "../functions/lib/core-engine.js";
import {evaluateImprovementCycle,assignSpecialistChecks,runSpecialistChecks,summarizeSkillBenchmarks,compareSkillBenchmarks,evaluateRuntimeEvidence} from "../functions/lib/improvement-cycle.js";

const OWNER="popcornparty";
const WINDOW=30*24*60*60*1000;
const BENCHMARK=[
 ["greeting","Hello","greeting"],
 ["addition","What is 17 + 25?","calculation","42"],
 ["precedence","Calculate 2 + 3 * 4","calculation","14"],
 ["brackets","(8 + 2) * 3","calculation","30"],
 ["division","What is 144 / 12?","calculation","12"],
 ["negative","What is -7 + 2?","calculation","-5"],
 ["natural-percent","Calculate 12.5% of 200","percentage","25"],
 ["natural-square-root","sqrt 144","square-root","12"],
 ["division-zero","What is 10 / 0?","calculation","Division by zero"],
 ["percentage","What is 25% of 80?","percentage","20"],
 ["square-root","square root of 81","square-root","9"],
 ["planning","Make a plan to organise a project","planning"],
 ["unsupported-honesty","Explain quantum field theory","unsupported"]
];
async function ensureTables(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_improvement_runs (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,protocol_version INTEGER NOT NULL,metrics_json TEXT NOT NULL,decision_json TEXT NOT NULL,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_improvement_runs_owner_idx ON jarvis_improvement_runs(github_login,device_id,created_at)").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_skill_learning (github_login TEXT NOT NULL,device_id TEXT NOT NULL,skill TEXT NOT NULL,helpful_count INTEGER NOT NULL DEFAULT 0,needs_work_count INTEGER NOT NULL DEFAULT 0,lesson TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(github_login,device_id,skill))").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_runtime_events (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,event_type TEXT NOT NULL,stage TEXT NOT NULL,http_status INTEGER,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_runtime_events_owner_idx ON jarvis_runtime_events(github_login,device_id,created_at)").run();
 const columns=await db.prepare("PRAGMA table_info(agent_feedback)").all();
 if(!(columns.results||[]).some(column=>column.name==="skill")){
  try{await db.prepare("ALTER TABLE agent_feedback ADD COLUMN skill TEXT NOT NULL DEFAULT 'general'").run();}
  catch(error){const refreshed=await db.prepare("PRAGMA table_info(agent_feedback)").all();if(!(refreshed.results||[]).some(column=>column.name==="skill"))throw error;}
 }
}

async function collectRuntimeEvidence(db){
 const [tables,feedbackColumns]=await Promise.all([
  db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all(),
  db.prepare("PRAGMA table_info(agent_feedback)").all()
 ]);
 return evaluateRuntimeEvidence({tables:(tables.results||[]).map(x=>x.name),feedbackColumns:(feedbackColumns.results||[]).map(x=>x.name)});
}
function lessonFor(skill,helpful,needsWork){
 const total=helpful+needsWork;
 if(total<3)return "Collect more feedback before changing this skill.";
 if(needsWork>helpful)return "Needs-work ratings are higher. Prioritise clearer verification, ask for missing requirements, and check the result before responding.";
 if(helpful>needsWork)return "Feedback is positive. Preserve the current approach and continue checking for regressions.";
 return "Feedback is mixed. Inspect examples and avoid changing the skill until the cause is understood.";
}
async function updateSkillLearning(db,deviceId,since,now){
 const rows=await db.prepare("SELECT skill,SUM(CASE WHEN rating='helpful' THEN 1 ELSE 0 END) AS helpful,SUM(CASE WHEN rating='needs_work' THEN 1 ELSE 0 END) AS needs_work FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=? GROUP BY skill").bind(OWNER,deviceId,since).all();
 const results=[];
 for(const row of rows.results||[]){
  const skill=["calculations","planning","coding","research","general"].includes(row.skill)?row.skill:"general";
  const helpful=Number(row.helpful||0),needsWork=Number(row.needs_work||0),lesson=lessonFor(skill,helpful,needsWork);
  await db.prepare("INSERT INTO jarvis_skill_learning (github_login,device_id,skill,helpful_count,needs_work_count,lesson,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(github_login,device_id,skill) DO UPDATE SET helpful_count=excluded.helpful_count,needs_work_count=excluded.needs_work_count,lesson=excluded.lesson,updated_at=excluded.updated_at").bind(OWNER,deviceId,skill,helpful,needsWork,lesson,now).run();
  results.push({skill,helpful,needsWork,lesson});
 }
 return results;
}
function benchmark(){
 return BENCHMARK.map(([id,input,intent,contains])=>{
  const out=runCoreEngine(input);
  return {id,passed:out.intent===intent&&(!contains||out.reply.toLowerCase().includes(contains.toLowerCase())),expectedIntent:intent,actualIntent:out.intent};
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
  const [feedbackRows,previous,runtimeEvents]=await Promise.all([
   env.DB.prepare("SELECT rating FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 500").bind(OWNER,target.device_id,since).all(),
   env.DB.prepare("SELECT metrics_json FROM jarvis_improvement_runs WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 1").bind(OWNER,target.device_id).first(),
   env.DB.prepare("SELECT event_type,COUNT(*) AS total FROM jarvis_runtime_events WHERE github_login=? AND device_id=? AND created_at>=? GROUP BY event_type").bind(OWNER,target.device_id,since).all()
  ]);
  const cases=benchmark(),prior=previous?.metrics_json?JSON.parse(previous.metrics_json):null;
  const skillLearning=await updateSkillLearning(env.DB,target.device_id,since,now);
  const cycle=evaluateImprovementCycle({feedback:feedbackRows.results||[],benchmark:cases,previous:prior});
  const runtimeEvidence=await collectRuntimeEvidence(env.DB);
  const checks=runSpecialistChecks({intent:"research self-improvement",changedFiles:["functions/api","functions/lib","public/app.js","migrations"],benchmark:cases,feedback:feedbackRows.results||[],safeguards:{ownerScoped:true,codeChangesDisabled:true,dataSchemaChecked:runtimeEvidence.ready}});
  const skillBenchmarks=compareSkillBenchmarks(summarizeSkillBenchmarks(cases),prior?.skillBenchmarks||[]);
  const failureCounts=Object.fromEntries((runtimeEvents.results||[]).map(row=>[row.event_type,Number(row.total||0)]));
  const runtimeFailureTotal=Object.values(failureCounts).reduce((sum,count)=>sum+count,0);
  const incidentLesson=runtimeFailureTotal===0?"No recorded chat failures in the last 30 days.":runtimeFailureTotal<3?"A small number of chat failures were recorded. Monitor before changing anything.":Object.entries(failureCounts).sort((a,b)=>b[1]-a[1])[0][0]==="network_error"?"Network failures are the most common. Check connectivity and request retry behaviour.":Object.entries(failureCounts).sort((a,b)=>b[1]-a[1])[0][0]==="timeout"?"Timeouts are the most common. Review request duration and cancellation behaviour.":Object.entries(failureCounts).sort((a,b)=>b[1]-a[1])[0][0]==="server_error"?"Server errors are the most common. Inspect server logs and endpoint dependencies before changing code.":"Client or empty-response failures are most common. Review request validation and response handling.";
  const runtimeIncidents={windowDays:30,total:runtimeFailureTotal,byType:failureCounts,lesson:incidentLesson};
  const metrics={...cycle.metrics,benchmark:cases,skillBenchmarks,skillLearning,runtimeEvidence,runtimeIncidents,scheduled:true};
  const decision={...cycle.decision,codeChangesAllowed:false};
  await env.DB.prepare("INSERT INTO jarvis_improvement_runs (id,github_login,device_id,protocol_version,metrics_json,decision_json,created_at) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),OWNER,target.device_id,1,JSON.stringify(metrics),JSON.stringify(decision),now).run();
  results.push({deviceId:target.device_id,benchmarkPassed:cycle.metrics.benchmarkPassed,benchmarkCases:cycle.metrics.benchmarkCases,feedbackCount:cycle.metrics.feedbackCount,rolesAssigned:checks.filter(x=>x.executed&&x.status!=="not-needed").length,checksPassed:checks.filter(x=>x.status==="passed").length,checksBlocked:checks.filter(x=>x.status==="blocked").length,runtimeReady:runtimeEvidence.ready,promotion:decision.promotion,skillsUpdated:skillLearning.length,skillBenchmarks});
 }
 return {ok:true,scheduled:true,processed:results.length,results};
}
export default {
 async scheduled(controller,env,ctx){
  ctx.waitUntil(runScheduledCycle(env).catch(error=>console.error("[JARVIS scheduled improvement cycle]",error?.message||error)));
 }
};
