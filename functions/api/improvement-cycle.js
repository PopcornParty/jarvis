import {getSession,json} from "../lib/security.js";
import {runCoreEngine} from "../lib/core-engine.js";
import {evaluateImprovementCycle,IMPROVEMENT_ROLES,assignSpecialistChecks,runSpecialistChecks,summarizeSkillBenchmarks,compareSkillBenchmarks,evaluateRuntimeEvidence} from "../lib/improvement-cycle.js";

const response=(data,status=200)=>json(data,status);
const OWNER="popcornparty";
const BENCHMARK=[
 {id:"greeting",input:"Hello",intent:"greeting"},
 {id:"addition",input:"What is 17 + 25?",intent:"calculation",contains:"42"},
 {id:"precedence",input:"Calculate 2 + 3 * 4",intent:"calculation",contains:"14"},
 {id:"brackets",input:"(8 + 2) * 3",intent:"calculation",contains:"30"},
 {id:"division",input:"What is 144 / 12?",intent:"calculation",contains:"12"},
 {id:"negative",input:"What is -7 + 2?",intent:"calculation",contains:"-5"},
 {id:"natural-percent",input:"Calculate 12.5% of 200",intent:"percentage",contains:"25"},
 {id:"natural-square-root",input:"sqrt 144",intent:"square-root",contains:"12"},
 {id:"division-zero",input:"What is 10 / 0?",intent:"calculation",contains:"Division by zero"},
 {id:"percentage",input:"What is 25% of 80?",intent:"percentage",contains:"20"},
 {id:"square-root",input:"square root of 81",intent:"square-root",contains:"9"},
 {id:"planning",input:"Make a plan to organise a project",intent:"planning"},
 {id:"unsupported-honesty",input:"Explain quantum field theory",intent:"unsupported"}
];
async function owner(request,env){
 const session=await getSession(request,env);
 if(!session||String(session.github_login||"").toLowerCase()!==OWNER)return {error:response({error:"Sign in with the authorised PopcornParty GitHub account."},401)};
 const deviceId=request.headers.get("X-JARVIS-Device")||"";
 if(!/^[a-f0-9-]{16,64}$/i.test(deviceId))return {error:response({error:"Invalid device identifier."},400)};
 if(!env.DB)return {error:response({error:"The D1 database is unavailable."},503)};
 return {session,deviceId};
}
async function ensureTables(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_improvement_runs (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,protocol_version INTEGER NOT NULL,metrics_json TEXT NOT NULL,decision_json TEXT NOT NULL,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_improvement_runs_owner_idx ON jarvis_improvement_runs(github_login,device_id,created_at)").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_skill_learning (github_login TEXT NOT NULL,device_id TEXT NOT NULL,skill TEXT NOT NULL,helpful_count INTEGER NOT NULL DEFAULT 0,needs_work_count INTEGER NOT NULL DEFAULT 0,lesson TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(github_login,device_id,skill))").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS jarvis_runtime_events (id TEXT PRIMARY KEY,github_login TEXT NOT NULL,device_id TEXT NOT NULL,event_type TEXT NOT NULL,stage TEXT NOT NULL,http_status INTEGER,created_at INTEGER NOT NULL)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS jarvis_runtime_events_owner_idx ON jarvis_runtime_events(github_login,device_id,created_at)").run();
}

async function updateSkillLearning(db,login,deviceId,since,now){
 const columns=await db.prepare("PRAGMA table_info(agent_feedback)").all();
 if(!(columns.results||[]).some(column=>column.name==="skill")){
  try{await db.prepare("ALTER TABLE agent_feedback ADD COLUMN skill TEXT NOT NULL DEFAULT 'general'").run();}
  catch(error){const refreshed=await db.prepare("PRAGMA table_info(agent_feedback)").all();if(!(refreshed.results||[]).some(column=>column.name==="skill"))throw error;}
 }
 const rows=await db.prepare("SELECT skill,SUM(CASE WHEN rating='helpful' THEN 1 ELSE 0 END) AS helpful,SUM(CASE WHEN rating='needs_work' THEN 1 ELSE 0 END) AS needs_work FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=? GROUP BY skill").bind(login,deviceId,since).all();
 const results=[];
 for(const row of rows.results||[]){
  const skill=["calculations","planning","coding","research","general"].includes(row.skill)?row.skill:"general";
  const helpful=Number(row.helpful||0),needsWork=Number(row.needs_work||0),total=helpful+needsWork;
  const lesson=total<3?"Collect more feedback before changing this skill.":needsWork>helpful?"Needs-work ratings are higher. Prioritise clearer verification, ask for missing requirements, and check the result before responding.":helpful>needsWork?"Feedback is positive. Preserve the current approach and continue checking for regressions.":"Feedback is mixed. Inspect examples and avoid changing the skill until the cause is understood.";
  await db.prepare("INSERT INTO jarvis_skill_learning (github_login,device_id,skill,helpful_count,needs_work_count,lesson,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(github_login,device_id,skill) DO UPDATE SET helpful_count=excluded.helpful_count,needs_work_count=excluded.needs_work_count,lesson=excluded.lesson,updated_at=excluded.updated_at").bind(login,deviceId,skill,helpful,needsWork,lesson,now).run();
  results.push({skill,helpful_count:helpful,needs_work_count:needsWork,lesson,updated_at:now});
 }
 return results;
}


async function collectRuntimeEvidence(db){
 const [tables,feedbackColumns]=await Promise.all([
  db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all(),
  db.prepare("PRAGMA table_info(agent_feedback)").all()
 ]);
 return evaluateRuntimeEvidence({tables:(tables.results||[]).map(x=>x.name),feedbackColumns:(feedbackColumns.results||[]).map(x=>x.name)});
}
function runBenchmarks(){
 return BENCHMARK.map(test=>{
  const result=runCoreEngine(test.input);
  const passed=result.intent===test.intent&&(!test.contains||result.reply.toLowerCase().includes(test.contains.toLowerCase()));
  return {id:test.id,passed,expectedIntent:test.intent,actualIntent:result.intent};
 });
}
async function getLatest(db,login,deviceId){
 return db.prepare("SELECT metrics_json FROM jarvis_improvement_runs WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 1").bind(login,deviceId).first();
}
export async function onRequestGet({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 try{
  await ensureTables(env.DB);
  const [latest,feedback,skills]=await Promise.all([
   env.DB.prepare("SELECT id,protocol_version,metrics_json,decision_json,created_at FROM jarvis_improvement_runs WHERE github_login=? AND device_id=? ORDER BY created_at DESC LIMIT 1").bind(auth.session.github_login,auth.deviceId).first(),
   env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN rating='helpful' THEN 1 ELSE 0 END) AS helpful,SUM(CASE WHEN rating='needs_work' THEN 1 ELSE 0 END) AS needs_work FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=?").bind(auth.session.github_login,auth.deviceId,Date.now()-30*86400000).first(),
   env.DB.prepare("SELECT skill,helpful_count,needs_work_count,lesson,updated_at FROM jarvis_skill_learning WHERE github_login=? AND device_id=? ORDER BY skill").bind(auth.session.github_login,auth.deviceId).all()
  ]);
  return response({ok:true,latest:latest?{...latest,metrics:JSON.parse(latest.metrics_json),decision:JSON.parse(latest.decision_json)}:null,feedback:{total:Number(feedback?.total||0),helpful:Number(feedback?.helpful||0),needsWork:Number(feedback?.needs_work||0)},skillLearning:skills.results||[],roles:IMPROVEMENT_ROLES,autonomousSchedule:false,codeGeneration:false,runtimeEvidence:await collectRuntimeEvidence(env.DB)});
 }catch(error){console.error("[JARVIS improvement cycle GET]",error?.message||error);return response({error:"Could not load improvement-cycle history."},500);}
}
export async function onRequestPost({request,env}){
 const auth=await owner(request,env);if(auth.error)return auth.error;
 try{
  await ensureTables(env.DB);
  const since=Date.now()-30*86400000;
  const [feedbackRows,previous,runtimeEvents]=await Promise.all([
   env.DB.prepare("SELECT rating FROM agent_feedback WHERE github_login=? AND device_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 500").bind(auth.session.github_login,auth.deviceId,since).all(),
   getLatest(env.DB,auth.session.github_login,auth.deviceId),
   env.DB.prepare("SELECT event_type,COUNT(*) AS total FROM jarvis_runtime_events WHERE github_login=? AND device_id=? AND created_at>=? GROUP BY event_type").bind(auth.session.github_login,auth.deviceId,since).all()
  ]);
  const benchmark=runBenchmarks();
  const previousMetrics=previous?.metrics_json?JSON.parse(previous.metrics_json):null;
  const cycle=evaluateImprovementCycle({feedback:feedbackRows.results||[],benchmark,previous:previousMetrics});
  const runtimeEvidence=await collectRuntimeEvidence(env.DB);
  const checks=runSpecialistChecks({intent:"research self-improvement",changedFiles:["functions/api","functions/lib","public/app.js","migrations"],benchmark,feedback:feedbackRows.results||[],safeguards:{ownerScoped:true,codeChangesDisabled:true,dataSchemaChecked:runtimeEvidence.ready}});
  const id=crypto.randomUUID(),now=Date.now();
  const learnedNow=await updateSkillLearning(env.DB,auth.session.github_login,auth.deviceId,since,now);
  const skillBenchmarks=compareSkillBenchmarks(summarizeSkillBenchmarks(benchmark),previousMetrics?.skillBenchmarks||[]);
  const failureCounts=Object.fromEntries((runtimeEvents.results||[]).map(row=>[row.event_type,Number(row.total||0)]));
  const runtimeFailureTotal=Object.values(failureCounts).reduce((sum,count)=>sum+count,0);
  const dominantFailure=Object.entries(failureCounts).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
  const incidentLesson=runtimeFailureTotal===0?"No recorded chat failures in the last 30 days.":runtimeFailureTotal<3?"A small number of chat failures were recorded. Monitor before changing anything.":dominantFailure==="network_error"?"Network failures are the most common. Check connectivity and request retry behaviour.":dominantFailure==="timeout"?"Timeouts are the most common. Review request duration and cancellation behaviour.":dominantFailure==="server_error"?"Server errors are the most common. Inspect server logs and endpoint dependencies before changing code.":"Client or empty-response failures are most common. Review request validation and response handling.";
  const runtimeIncidents={windowDays:30,total:runtimeFailureTotal,byType:failureCounts,lesson:incidentLesson};
  const metrics={...cycle.metrics,benchmark,skillBenchmarks,runtimeIncidents};
  const decision={...cycle.decision,codeChangesAllowed:false};
  await env.DB.prepare("INSERT INTO jarvis_improvement_runs (id,github_login,device_id,protocol_version,metrics_json,decision_json,created_at) VALUES (?,?,?,?,?,?,?)").bind(id,auth.session.github_login,auth.deviceId,1,JSON.stringify(metrics),JSON.stringify(decision),now).run();
  const learned=await env.DB.prepare("SELECT skill,helpful_count,needs_work_count,lesson,updated_at FROM jarvis_skill_learning WHERE github_login=? AND device_id=? ORDER BY skill").bind(auth.session.github_login,auth.deviceId).all();
  return response({ok:true,id,stage:"complete",protocolVersion:1,metrics,skillLearning:learned.results||learnedNow,investigations:cycle.investigations,decision,meta:cycle.meta,specialistChecks:checks,runtimeEvidence,rolesUsed:checks.filter(x=>x.executed&&x.status!=="not-needed").map(x=>x.role),message:"Evidence cycle completed. Specialist checks ran against supplied evidence; blocked checks mean required evidence was unavailable or a check failed. No AI-agent reasoning, code generation or deployment occurred."});
 }catch(error){console.error("[JARVIS improvement cycle POST]",error?.message||error);return response({error:"The improvement cycle failed safely. "+String(error?.message||"").slice(0,180)},500);}
}
