(()=>{
 const $=s=>document.querySelector(s);
 const labels={"architect":"System architect","domain-expert":"Domain expert","implementation-specialist":"Coding specialist","research-analyst":"Research specialist","critic":"Independent critic","security-reviewer":"Security specialist","test-engineer":"Test engineer","user-advocate":"User advocate","fact-checker":"Fact checker","performance-engineer":"Performance engineer","accessibility-reviewer":"Accessibility specialist","data-engineer":"Data engineer","api-integrator":"API specialist","documentation-writer":"Documentation specialist","devops-engineer":"DevOps specialist"};
 function card(parent,title,body,meta){
  const el=document.createElement("article");el.className="result-card";
  const h=document.createElement("b");h.textContent=title;
  const p=document.createElement("p");p.textContent=body||"";
  const small=document.createElement("small");small.textContent=meta||"";
  el.append(h,p,small);parent.append(el);
 }
 function stat(label,value){const el=document.createElement("div");const b=document.createElement("b");b.textContent=String(value);const small=document.createElement("small");small.textContent=label;el.append(b,small);return el;}
 async function loadAgentStats(){
  const host=$("#agentStats"),roles=$("#agentRoleStats");if(!host||!roles)return;
  host.textContent="Loading specialist performance…";roles.replaceChildren();
  try{
   const [profileResult,historyResult]=await Promise.allSettled([api("/api/specialist-training"),api("/api/self-training")]);
   const history=historyResult.status==="fulfilled"?historyResult.value:{};
   const specialists=(profileResult.status==="fulfilled"?profileResult.value.profiles:history.specialists)||[];
   const runs=history.runs||[];
   const totalRuns=specialists.reduce((n,x)=>n+(Number(x.successful_runs)||0),0);
   const certified=specialists.filter(x=>x.status==="certified").length;
   const avg=specialists.length?specialists.reduce((n,x)=>n+(Number(x.average_score)||0),0)/specialists.length:0;
   const models=new Set(runs.flatMap(x=>(x.agents||[]).map(a=>a.model).filter(Boolean)));
   host.replaceChildren();
   const stats=document.createElement("div");stats.className="auto-stats";
   stats.append(stat("SPECIALIST ROLES",specialists.length),stat("CERTIFIED",certified),stat("SUCCESSFUL EVALUATIONS",totalRuns),stat("AVERAGE SCORE",avg.toFixed(1)+"/10"),stat("MODEL FAMILIES USED",models.size),stat("MASTER TRAINING RUNS",runs.length));
   host.append(stats);
   for(const item of specialists){
    const modelRuns=runs.flatMap(x=>x.agents||[]).filter(a=>a.role===item.role);
    const last=modelRuns.at(-1);
    card(roles,labels[item.role]||item.role,
     "Profile v"+item.version+" · "+(item.status||"provisional")+" · "+(item.successful_runs||0)+" successful evaluations",
     "Average "+(Number(item.average_score)||0).toFixed(1)+"/10 · "+modelRuns.length+" recorded calls"+(last?" · Latest model "+last.model:""));
   }
   if(!specialists.length)roles.textContent="No specialist profiles yet. JARVIS creates and trains specialist profiles when real tasks require them.";
  }catch(error){host.textContent="Specialist statistics unavailable: "+error.message;roles.replaceChildren();}
 }
 $("#refreshAgentStats")?.addEventListener("click",loadAgentStats);
 window.addEventListener("jarvis:show-agents",loadAgentStats);

 const trainingButton=$("#startSpecialistTraining"),trainingStatus=$("#specialistTrainingStatus"),trainingProgress=$("#specialistTrainingProgress");
 let trainingBusy=false,trainingPoll=null;
 function renderTrainingProgress(progress){
  if(!trainingProgress||!progress)return;
  trainingProgress.replaceChildren();
  const summary=document.createElement("p");summary.className="tool-help";
  summary.textContent=(progress.completed||0)+" / "+(progress.planned||0)+" specialists trained · "+(progress.failed||0)+" failed";
  trainingProgress.append(summary);
  for(const agent of (progress.agents||[])){
   const el=document.createElement("article");el.className="result-card";
   const h=document.createElement("b");h.textContent=labels[agent.role]||agent.role;
   const p=document.createElement("p");p.textContent=agent.message||agent.status||"Queued";
   const meta=document.createElement("small");meta.textContent=agent.status==="completed"?"PROFILE SAVED":agent.status==="failed"?"TRAINING FAILED":agent.status==="running"?"TRAINING…":"QUEUED";
   el.append(h,p,meta);trainingProgress.append(el);
  }
 }
 async function refreshSpecialistTraining(){
  try{
   const data=await api("/api/specialist-training"),profiles=data.profiles||[];
   renderTrainingProgress({planned:profiles.length,completed:profiles.length,failed:0,agents:profiles.map(p=>({role:p.role,status:"completed",message:"Version "+p.version+" · "+p.status+" · "+p.successful_runs+" evaluated successful runs"}))});
   if(!profiles.length&&trainingStatus)trainingStatus.textContent="No specialist profiles have been trained yet. JARVIS creates profiles automatically when needed.";
  }catch(error){if(trainingStatus)trainingStatus.textContent=error.message}
 }
 async function startSpecialistTraining(){
  if(trainingBusy)return;
  trainingBusy=true;if(trainingButton)trainingButton.disabled=true;
  const progressId=crypto.randomUUID();if(trainingStatus)trainingStatus.textContent="Training the active specialist profiles…";
  renderTrainingProgress({planned:0,completed:0,failed:0,agents:[]});
  let seen=0;
  trainingPoll=setInterval(async()=>{
   try{const snap=await api("/api/agent-progress?id="+encodeURIComponent(progressId));if(snap.progress&&snap.progress.sequence>=seen){seen=snap.progress.sequence;renderTrainingProgress(snap.progress);if(trainingStatus)trainingStatus.textContent=snap.progress.message||"Training specialists…";}}catch{}
  },850);
  try{
   const result=await api("/api/specialist-training",{method:"POST",body:JSON.stringify({progressId})});
   renderTrainingProgress({planned:result.planned,completed:result.completed,failed:result.failed,agents:(result.results||[]).map(x=>({role:x.role,status:x.ok?"completed":"failed",message:x.ok?"Profile saved · version "+x.version:x.error}))});
   if(trainingStatus)trainingStatus.textContent=result.failed===0?"Training complete. "+result.completed+" specialist profiles saved.":result.completed+" profiles saved; "+result.failed+" failed.";
   await loadAgentStats();
  }catch(error){if(trainingStatus)trainingStatus.textContent="Training could not complete: "+error.message}
  finally{if(trainingPoll)clearInterval(trainingPoll);trainingPoll=null;trainingBusy=false;if(trainingButton)trainingButton.disabled=false;}
 }
 trainingButton?.addEventListener("click",startSpecialistTraining);
 window.addEventListener("jarvis:show-train",refreshSpecialistTraining);

 const selfTrainButton=$("#startSelfTraining"),selfTrainStatus=$("#selfTrainingStatus");
 let selfTrainBusy=false;
 function addLogCard(parent,title,body,meta){
  const el=document.createElement("article");el.className="result-card";
  const h=document.createElement("b");h.textContent=title;
  const p=document.createElement("p");p.textContent=body||"";
  const small=document.createElement("small");small.textContent=meta||"";
  el.append(h,p,small);parent.append(el);
 }
 async function loadSelfTraining(){
  const summary=$("#selfTrainingSummary"),logs=$("#selfTrainingLogs"),team=$("#selfTrainingAgents");
  if(!summary||!logs||!team)return;
  try{
   const data=await api("/api/self-training");
   $("#selfTrainVersion").textContent=data.profile?.version||0;
   $("#selfTrainAgents").textContent=data.totals?.agents_trained||0;
   $("#selfTrainRuns").textContent=data.totals?.runs||0;
   $("#selfTrainSources").textContent=data.totals?.sources_found||0;
   $("#selfTrainUpdated").textContent=data.profile?.updated_at?"Last updated "+new Date(data.profile.updated_at).toLocaleString():"No master prompt update yet.";
   summary.replaceChildren();
   if(data.profile){
    addLogCard(summary,"MASTER PROMPT v"+data.profile.version,data.profile.prompt_text,"Persistent prompt used by future Master AI conversations.");
    if(data.profile.strengths?.length)addLogCard(summary,"IDENTIFIED STRENGTHS",data.profile.strengths.join(" · "),"");
    if(data.profile.weaknesses?.length)addLogCard(summary,"KNOWN WEAKNESSES",data.profile.weaknesses.join(" · "),"");
   }else summary.textContent="No learned master prompt yet.";
   team.replaceChildren();
   for(const item of (data.specialists||[]))addLogCard(team,labels[item.role]||item.role,"Version "+item.version+" · "+item.status+" · "+item.successful_runs+" independently evaluated successful runs","Updated "+new Date(item.updated_at).toLocaleString());
   if(!(data.specialists||[]).length)team.textContent="No specialist profiles yet.";
   logs.replaceChildren();
   for(const run of (data.runs||[])){
    const detail=["Strengths: "+(run.strengths||[]).join(" · "),"Weaknesses: "+(run.weaknesses||[]).join(" · "),"Bugs/risks: "+(run.bugs||[]).join(" · "),"Improvements: "+(run.improvements||[]).join(" · ")].filter(x=>!x.endsWith(": ")).join("\n");
    addLogCard(logs,(run.status||"RUN").toUpperCase()+" · "+new Date(run.created_at).toLocaleString(),run.summary+"\n"+detail,"Agents trained "+run.agents_trained+" · failed "+run.agents_failed+" · web results "+run.sources_found+" · quality "+(run.quality_score??"n/a")+"/10 · master prompt v"+(run.prompt_version??"unchanged"));
    for(const agent of (run.agents||[]))addLogCard(logs,(labels[agent.role]||agent.role)+" · "+agent.status,"Model: "+agent.model+"\n"+(agent.findings||[]).join(" · ")+(agent.error||""),"Score "+(agent.score??"n/a")+"/10");
    for(const bench of (run.models?.benchmarks||[]))addLogCard(logs,"MODEL BENCHMARK · "+bench.model,"Strengths: "+(bench.strengths||[]).join(" · ")+"\nWeaknesses: "+(bench.weaknesses||[]).join(" · "),"Independent judge score "+(bench.score??"unavailable")+"/10");
    for(const source of (run.sources||[])){try{const url=new URL(source.url);if(!["https:","http:"].includes(url.protocol))continue;const el=document.createElement("article");el.className="result-card";const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=source.title||url.hostname;const p=document.createElement("p");p.textContent=source.snippet||"Research result";el.append(a,p);logs.append(el);}catch{}}
   }
   if(!(data.runs||[]).length)logs.textContent="No training runs recorded yet.";
  }catch(error){if(selfTrainStatus)selfTrainStatus.textContent="Could not load self-training history: "+error.message;}
 }
 async function startMasterSelfTraining(){
  if(selfTrainBusy||!selfTrainButton)return;
  selfTrainBusy=true;selfTrainButton.disabled=true;$("#selfTrainOrb")?.classList.add("active");
  selfTrainStatus.textContent="Inspecting JARVIS source, researching current AI practices and training specialist models…";
  try{
   const result=await api("/api/self-training",{method:"POST",body:JSON.stringify({runId:crypto.randomUUID()})});
   selfTrainStatus.textContent="Completed. Master prompt v"+result.version+" saved. "+result.agents_trained+" agents trained, "+result.agents_failed+" failed, "+result.sources_found+" web results. Quality "+result.quality_score+"/10.";
   await loadSelfTraining();await loadAgentStats();
  }catch(error){selfTrainStatus.textContent="Self-training did not complete: "+error.message;await loadSelfTraining();}
  finally{selfTrainBusy=false;selfTrainButton.disabled=false;$("#selfTrainOrb")?.classList.remove("active");}
 }
 selfTrainButton?.addEventListener("click",startMasterSelfTraining);
 $("#refreshSelfTraining")?.addEventListener("click",loadSelfTraining);
 window.addEventListener("jarvis:show-train",loadSelfTraining);
})();