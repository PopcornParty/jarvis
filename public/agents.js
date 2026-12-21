(()=>{
 const $=s=>document.querySelector(s);
 const views=["assistant","code","research","memory","train"];
 function showView(name){
  for(const view of views){const panel=$("#"+view+"View");if(panel)panel.classList.toggle("hidden",view!==name)}
  document.querySelectorAll(".nav-item[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===name));
  if(name==="train")loadLessons();
 }
 window.addEventListener("jarvis:show-train",loadLessons);
 window.addEventListener("jarvis:show-agents",loadAgentSettings);
 function message(text){const el=$("#lessonStatus");if(el)el.textContent=text}
 function showEmpty(text){const list=$("#lessonList");list.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent=text;list.append(p)}
 async function loadLessons(){
  const list=$("#lessonList");if(!list)return;showEmpty("Loading saved lessons…");
  try{
   const data=await api("/api/agent-lessons");list.replaceChildren();
   if(!data.items?.length){showEmpty("No lessons saved yet. Add a specific preference or correction above.");return}
   for(const item of data.items){
    const card=document.createElement("article");card.className="result-card";
    const p=document.createElement("p");p.textContent=item.lesson;
    const meta=document.createElement("small");meta.textContent="Saved "+new Date(item.created_at).toLocaleString();
    const del=document.createElement("button");del.type="button";del.className="control-button";del.textContent="DELETE";
    del.addEventListener("click",async()=>{del.disabled=true;try{await api("/api/agent-lessons",{method:"DELETE",body:JSON.stringify({id:item.id})});await loadLessons();message("Lesson deleted.")}catch(error){message(error.message);del.disabled=false}});
    card.append(p,meta,del);list.append(card);
   }
   message(data.items.length+" of "+data.limit+" lessons saved on this device.");
  }catch(error){showEmpty(error.message);message("Lessons unavailable. Check sign-in and the D1 migration.")}
 }
 $("#saveLesson")?.addEventListener("click",async()=>{
  const input=$("#lessonInput"),lesson=input.value.trim();if(lesson.length<8){message("Write a specific lesson of at least 8 characters.");return}
  const button=$("#saveLesson");button.disabled=true;message("Saving lesson…");
  try{await api("/api/agent-lessons",{method:"POST",body:JSON.stringify({lesson})});input.value="";await loadLessons();message("Lesson saved. JARVIS will use it as contextual guidance when relevant.")}
  catch(error){message(error.message)}
  finally{button.disabled=false}
 });
 $("#deleteAllLessons")?.addEventListener("click",async()=>{
  if(!confirm("Delete all saved JARVIS lessons for this device?"))return;
  const button=$("#deleteAllLessons");button.disabled=true;
  try{await api("/api/agent-lessons",{method:"DELETE",body:JSON.stringify({all:true})});await loadLessons();message("All lessons deleted.")}
  catch(error){message(error.message)}
  finally{button.disabled=false}
 });

 const labels={"architect":"System architect","domain-expert":"Domain expert","implementation-specialist":"Implementation specialist","research-analyst":"Research analyst","critic":"Independent critic","security-reviewer":"Security reviewer","test-engineer":"Test engineer","user-advocate":"User advocate","fact-checker":"Fact checker","performance-engineer":"Performance engineer","accessibility-reviewer":"Accessibility reviewer","data-engineer":"Data engineer","api-integrator":"API integrator","documentation-writer":"Documentation writer","devops-engineer":"DevOps engineer"};
 let agentSettings=null;
 async function loadAgentSettings(){
  const list=$("#agentRoleList");if(!list)return;list.replaceChildren();$("#agentSettingsStatus").textContent="Loading specialist settings…";
  try{
   agentSettings=await api("/api/agent-settings");
   for(const role of agentSettings.roles){
    const required=agentSettings.required.includes(role),enabled=agentSettings.enabled.includes(role);
    const label=document.createElement("label");label.className="agent-role";
    const input=document.createElement("input");input.type="checkbox";input.value=role;input.checked=enabled;input.disabled=required;
    const copy=document.createElement("span");copy.className="agent-role-copy";
    const name=document.createElement("b");name.textContent=labels[role]||role;
    const meta=document.createElement("small");meta.textContent=required?"Required quality safeguard":"Available to the planner";
    copy.append(name,meta);label.append(input,copy);list.append(label);
   }
   $("#agentSettingsStatus").textContent=agentSettings.enabled.length+" of "+agentSettings.roles.length+" roles enabled. Three core review roles are locked on.";
  }catch(error){$("#agentSettingsStatus").textContent=error.message}
 }
 $("#saveAgentSettings")?.addEventListener("click",async()=>{
  const button=$("#saveAgentSettings");button.disabled=true;$("#agentSettingsStatus").textContent="Saving specialist team…";
  try{
   const enabled=[...$("#agentRoleList").querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value);
   agentSettings=await api("/api/agent-settings",{method:"POST",body:JSON.stringify({enabled})});
   $("#agentSettingsStatus").textContent=agentSettings.enabled.length+" roles enabled. Changes apply to the next orchestrated request.";
  }catch(error){$("#agentSettingsStatus").textContent=error.message}
  finally{button.disabled=false}
 });

 const trainingButton=$("#startSpecialistTraining");
 const trainingStatus=$("#specialistTrainingStatus");
 const trainingProgress=$("#specialistTrainingProgress");
 let trainingBusy=false,trainingPoll=null;
 function renderTrainingProgress(progress){
  if(!trainingProgress||!progress)return;
  trainingProgress.replaceChildren();
  const summary=document.createElement("p");summary.className="tool-help";
  summary.textContent=(progress.completed||0)+" / "+(progress.planned||0)+" specialists trained";
  trainingProgress.append(summary);
  for(const agent of (progress.agents||[])){
   const card=document.createElement("article");card.className="result-card";
   const title=document.createElement("b");title.textContent=labels[agent.role]||agent.role;
   const detail=document.createElement("p");detail.textContent=agent.message||agent.status||"Queued";
   const meta=document.createElement("small");meta.textContent=agent.status==="completed"?"PROFILE SAVED":agent.status==="failed"?"TRAINING FAILED":agent.status==="running"?"TRAINING…":"QUEUED";
   card.append(title,detail,meta);trainingProgress.append(card);
  }
 }
 async function refreshSpecialistTraining(){
  try{
   const data=await api("/api/specialist-training");
   renderTrainingProgress({planned:data.profiles.length,completed:data.profiles.length,agents:data.profiles.map(p=>({role:p.role,status:"completed",message:"Version "+p.version+" · "+p.status+" · "+p.successful_runs+" evaluated successful runs"}))});
   if(!data.profiles.length&&trainingStatus)trainingStatus.textContent="No specialist profiles have been trained yet. Press START TRAINING.";
  }catch(error){if(trainingStatus)trainingStatus.textContent=error.message}
 }
 async function startSpecialistTraining(){
  if(trainingBusy)return;
  trainingBusy=true;trainingButton.disabled=true;
  const progressId=crypto.randomUUID();
  trainingStatus.textContent="Preparing the enabled specialist team…";
  renderTrainingProgress({planned:0,completed:0,agents:[]});
  let seen=0;
  trainingPoll=setInterval(async()=>{
   try{
    const snap=await api("/api/agent-progress?id="+encodeURIComponent(progressId));
    if(snap.progress&&snap.progress.sequence>=seen){seen=snap.progress.sequence;renderTrainingProgress(snap.progress);trainingStatus.textContent=snap.progress.message||"Training specialists…";}
   }catch{}
  },850);
  try{
   const result=await api("/api/specialist-training",{method:"POST",body:JSON.stringify({progressId})});
   renderTrainingProgress({planned:result.planned,completed:result.completed,agents:result.results.map(x=>({role:x.role,status:x.ok?"completed":"failed",message:x.ok?"Profile saved · version "+x.version:x.error}))});
   trainingStatus.textContent=result.failed===0?"Training complete. All "+result.completed+" enabled specialist profiles were saved.":"Training finished with "+result.completed+" successful and "+result.failed+" failed profiles. You can retry to refresh the failures.";
  }catch(error){trainingStatus.textContent="Training could not complete: "+error.message}
  finally{if(trainingPoll)clearInterval(trainingPoll);trainingPoll=null;trainingBusy=false;trainingButton.disabled=false}
 }
 trainingButton?.addEventListener("click",startSpecialistTraining);
 window.addEventListener("jarvis:show-train",refreshSpecialistTraining);
 
 const selfTrainButton=$("#startSelfTraining"),selfTrainStatus=$("#selfTrainingStatus");
 let selfTrainBusy=false;
 function addLogCard(parent,title,body,meta){
  const card=document.createElement("article");card.className="result-card";
  const h=document.createElement("b");h.textContent=title;
  const p=document.createElement("p");p.textContent=body||"";
  const small=document.createElement("small");small.textContent=meta||"";
  card.append(h,p,small);parent.append(card);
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
   $("#selfTrainUpdated").textContent=data.profile?.updated_at?("Last updated "+new Date(data.profile.updated_at).toLocaleString()):"No master prompt update yet.";
   summary.replaceChildren();
   if(data.profile){
    addLogCard(summary,"MASTER PROMPT v"+data.profile.version,data.profile.prompt_text,"Persistent prompt used by future Master AI conversations.");
    if(data.profile.strengths.length)addLogCard(summary,"IDENTIFIED STRENGTHS",data.profile.strengths.join(" · "),"");
    if(data.profile.weaknesses.length)addLogCard(summary,"KNOWN WEAKNESSES",data.profile.weaknesses.join(" · "),"");
   }else summary.textContent="No learned master prompt yet.";
   team.replaceChildren();
   for(const item of (data.specialists||[]))addLogCard(team,item.role,"Version "+item.version+" · "+item.status+" · "+item.successful_runs+" independently evaluated successful runs","Updated "+new Date(item.updated_at).toLocaleString());
   if(!(data.specialists||[]).length)team.textContent="No saved specialist profiles.";
   logs.replaceChildren();
   for(const run of (data.runs||[])){
    const detail=["Strengths: "+run.strengths.join(" · "),"Weaknesses: "+run.weaknesses.join(" · "),"Bugs/risks: "+run.bugs.join(" · "),"Improvements: "+run.improvements.join(" · ")].filter(x=>!x.endsWith(": ")).join("\n");
    addLogCard(logs,(run.status||"RUN").toUpperCase()+" · "+new Date(run.created_at).toLocaleString(),run.summary+"\n"+detail,"Agents trained "+run.agents_trained+" · failed "+run.agents_failed+" · web results "+run.sources_found+" · quality "+(run.quality_score??"n/a")+"/10 · master prompt v"+(run.prompt_version??"unchanged"));
    for(const agent of (run.agents||[]))addLogCard(logs,agent.role+" · "+agent.status,"Model: "+agent.model+"\n"+(agent.findings||[]).join(" · ")+(agent.error||""),"Score "+(agent.score??"n/a")+"/10");
    for(const bench of (run.models?.benchmarks||[]))addLogCard(logs,"MODEL BENCHMARK · "+bench.model,"Strengths: "+(bench.strengths||[]).join(" · ")+"\\nWeaknesses: "+(bench.weaknesses||[]).join(" · "),"Same evaluation task · independent judge score "+(bench.score??"unavailable")+"/10");
    for(const source of (run.sources||[])){try{const url=new URL(source.url);if(!["https:","http:"].includes(url.protocol))continue;const card=document.createElement("article");card.className="result-card";const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=source.title||url.hostname;const p=document.createElement("p");p.textContent=source.snippet||"Research result";card.append(a,p);logs.append(card);}catch{}}
   }
   if(!(data.runs||[]).length)logs.textContent="No training runs recorded yet.";
  }catch(error){selfTrainStatus.textContent="Could not load self-training history: "+error.message;}
 }
 async function startMasterSelfTraining(){
  if(selfTrainBusy)return;
  selfTrainBusy=true;selfTrainButton.disabled=true;$("#selfTrainOrb")?.classList.add("active");
  selfTrainStatus.textContent="Inspecting JARVIS source, searching current AI research and training enabled specialist models…";
  try{
   const result=await api("/api/self-training",{method:"POST",body:JSON.stringify({runId:crypto.randomUUID()})});
   selfTrainStatus.textContent="Completed. Master prompt v"+result.version+" saved. "+result.agents_trained+" agents trained, "+result.agents_failed+" failed, "+result.sources_found+" web results. Quality "+result.quality_score+"/10.";
   await loadSelfTraining();
  }catch(error){selfTrainStatus.textContent="Self-training did not complete: "+error.message;await loadSelfTraining();}
  finally{selfTrainBusy=false;selfTrainButton.disabled=false;$("#selfTrainOrb")?.classList.remove("active");}
 }
 selfTrainButton?.addEventListener("click",startMasterSelfTraining);
 $("#refreshSelfTraining")?.addEventListener("click",loadSelfTraining);
 window.addEventListener("jarvis:show-train",loadSelfTraining);
})();
