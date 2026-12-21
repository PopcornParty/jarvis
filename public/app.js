const $=s=>document.querySelector(s);
const messages=$("#messages"),promptBox=$("#prompt"),form=$("#chatForm");
const DEVICE_KEY="jarvis_device_id";
let loadedFileSha=null,loadedFileRepo="",loadedFilePath="";
let deviceId=localStorage.getItem(DEVICE_KEY);
if(!/^[a-f0-9-]{16,64}$/i.test(deviceId||"")){deviceId=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,deviceId);}
let history=[],activeRequest=null,chatPreferences=[],lastAssistantReply="",recognition=null,voiceOutputEnabled=false,callActive=false,assistantSpeaking=false,restartTimer=null,voiceSendTimer=null,voiceQueue=Promise.resolve();
async function saveChatHistory(){try{await api("/api/chat-history",{method:"POST",body:JSON.stringify({messages:history.slice(-200)})});}catch(error){console.warn("JARVIS chat history could not be saved:",error.message);}}
async function loadChatHistory(){try{const data=await api("/api/chat-history");history=(data.messages||[]).map(item=>({role:item.role,content:item.content}));messages.replaceChildren();if(!history.length){addMessage("assistant","JARVIS online. How can I assist?","SYSTEM READY");return;}for(const item of history)addMessage(item.role,item.content);}catch(error){addMessage("assistant","I couldn't load the saved conversation. "+error.message,"HISTORY ERROR");}}
function timeLabel(){return new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit"}).format(new Date())}
function addMessage(role,text,label){const row=document.createElement("div"),avatar=document.createElement("div"),wrap=document.createElement("div"),sender=document.createElement("span"),bubble=document.createElement("div"),stamp=document.createElement("span");row.className="message "+(role==="user"?"user-message":"assistant-message");avatar.className="avatar";avatar.textContent=role==="user"?"Y":"J";wrap.className="bubble-wrap";sender.className="sender";sender.textContent=role==="user"?"YOU":"JARVIS";bubble.className="bubble";bubble.textContent=text;stamp.className="message-time";stamp.textContent=label||timeLabel();wrap.append(sender,bubble,stamp);row.append(avatar,wrap);messages.append(row);messages.scrollTop=messages.scrollHeight;return bubble}
function classifyFeedbackSkill(input){const s=String(input||"").toLowerCase();if(["calculate","math","equation","percent","percentage","sqrt","square root"].some(x=>s.includes(x))||/\d\s*[+*/^-]\s*\d/.test(s))return "calculations";if(["plan","planning","organis","organize","schedule","steps","roadmap"].some(x=>s.includes(x)))return "planning";if(["code","coding","program","debug","bug","repo","github","javascript","python","html","css","api"].some(x=>s.includes(x)))return "coding";if(["research","sources","compare","investigate","look up","latest","find out"].some(x=>s.includes(x)))return "research";return "general"}
function addAgentFeedback(bubble){
 const wrap=bubble.parentElement;
 if(!wrap||wrap.querySelector(".agent-feedback"))return;
 const controls=document.createElement("div");controls.className="agent-feedback";
 const helpful=document.createElement("button");helpful.type="button";helpful.className="control-button";helpful.textContent="HELPFUL";
 const improve=document.createElement("button");improve.type="button";improve.className="control-button";improve.textContent="NEEDS WORK";
 const status=document.createElement("small");status.className="tool-help";
 const previousUser=history.length>1?history.at(-2)?.content:"";const skill=classifyFeedbackSkill(previousUser);
  const send=async(rating,comment="")=>{
  helpful.disabled=true;improve.disabled=true;
  try{const result=await api("/api/agent-feedback",{method:"POST",body:JSON.stringify({rating,comment,skill})});status.textContent="Feedback recorded for future independent evaluation."; }
  catch(error){status.textContent="Feedback could not be saved: "+error.message;helpful.disabled=false;improve.disabled=false;}
 };
 helpful.addEventListener("click",()=>send("helpful"));
 improve.addEventListener("click",()=>send("needs_work"));
 controls.append(helpful,improve,status);wrap.append(controls);
}
function setBusy(v,task=""){$("#systemStatus").textContent=v?"WORKING":"STANDBY";$("#statusDot").classList.toggle("working",v);$("#coreMessage").textContent=v?(task?`Working on: ${task.slice(0,72)}${task.length>72?"…":""}`:"Working on your request"):"Intelligence system ready";form.querySelector(".send-button").disabled=v}
function setCallState(state,detail){$("#voiceTitle").textContent=state;$("#voiceSubtitle").textContent=detail;$("#voiceVisual").classList.toggle("listening",state==="Listening…");$("#voiceVisual").classList.toggle("speaking",state==="JARVIS is speaking",);$("#voiceVisual").classList.toggle("thinking",state==="Thinking…")}
function updateTranscript(who,text){const el=$("#voiceTranscript");if(el.textContent==="Your conversation transcript will appear here.")el.textContent="";const line=document.createElement("p");line.className="transcript-line";const b=document.createElement("b");b.textContent=who+": ";line.append(b,document.createTextNode(text));el.append(line);el.scrollTop=el.scrollHeight}
let voiceGeneration=0,activeAudio=null,activeAudioSource=null,voiceAudioContext=null,activeTtsController=null,voiceFinalText="",voiceInterimText="",voiceSilenceTimer=null,thinkingSpeechTimer=null,recognitionWanted=false,micMuted=false;
function speakWithBrowserVoice(text){
 return new Promise((resolve,reject)=>{
  if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){reject(Error("This browser does not support device speech."));return}
  const engine=window.speechSynthesis;
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang="en-GB";
  utterance.volume=1;
  utterance.rate=1;
  utterance.pitch=1;
  let settled=false;
  const finish=(error)=>{if(settled)return;settled=true;clearTimeout(watchdog);error?reject(error):resolve()};
  const watchdog=setTimeout(()=>finish(Error("Safari did not start audio playback. Tap the voice button again and check the iPhone audio route.")),8000);
  utterance.onstart=()=>{if(callActive)setCallState("JARVIS is speaking","")};
  utterance.onend=()=>finish();
  utterance.onerror=e=>finish(e.error==="canceled"||e.error==="interrupted"?null:Error("Safari could not play the iPhone voice."));
  try{engine.resume();engine.speak(utterance)}catch(e){finish(e)}
 });
}
async function speak(text,{resumeListening=true}={}){
 if(!callActive)return;
 const id=++voiceGeneration;
 assistantSpeaking=true;
 setCallState("JARVIS is speaking","");
 try{
  await speakWithBrowserVoice(text);
  if(id!==voiceGeneration||!callActive)return;
  assistantSpeaking=false;
  if(resumeListening){
   if(micMuted)setCallState("Microphone muted","Tap UNMUTE MIC when you want to speak.");
   else{setCallState("Listening…","");startRecognition();}
  }
 }catch(error){
  if(id!==voiceGeneration)return;
  assistantSpeaking=false;
  if(callActive){if(micMuted)setCallState("Microphone muted","Tap UNMUTE MIC when you want to speak.");else{setCallState("Listening…","");startRecognition();}}
 }
}
function stopVoiceOutput(){
 voiceGeneration++;
 if("speechSynthesis" in window)window.speechSynthesis.cancel();
 assistantSpeaking=false;
}
async function sendMessage(text,{fromCall=false}={}){
 const clean=text.trim();if(!clean)return;
 const correction=/\b(?:you )?(?:don'?t|do not) need to say that\b|\bstop narrating\b|\bskip the play[- ]by[- ]play\b/i.test(clean);
 if(correction){const preference="Do not narrate routine actions or announce obvious progress. Work quietly, then give a concise result when there is something useful to report.";if(!chatPreferences.includes(preference))chatPreferences.push(preference);const note="Got it. I’ll skip routine play-by-play for the rest of this chat and focus on the result.";addMessage("user",clean);addMessage("assistant",note);history.push({role:"user",content:clean},{role:"assistant",content:note});lastAssistantReply=note;saveChatHistory();if(fromCall){updateTranscript("YOU",clean);updateTranscript("JARVIS",note);speak(note)}return;}
 if(fromCall){pauseRecognition();setCallState("Thinking…",/\bwho (created|made|founded) you\b|\bwho is your (creator|founder)\b/i.test(clean)?"Identifying my creator…":"Working through your request…");updateTranscript("YOU",clean);clearTimeout(thinkingSpeechTimer);if(/\b(search|research|look up|find sources|investigate|build|create|code|fix|debug|analyse|analyze|compare|plan|calculate|run tests|check the repo|inspect)\b/i.test(clean)){thinkingSpeechTimer=setTimeout(()=>{if(callActive&&activeRequest&&!assistantSpeaking)speak("I'll work through that now.",{resumeListening:false})},1800)}}
 addMessage("user",clean);history.push({role:"user",content:clean});promptBox.value="";promptBox.style.height="auto";setBusy(true,clean);if(callActive)stopVoiceOutput();const taskLabel=clean.replace(/\s+/g," ").trim().slice(0,72);const pending=addMessage("assistant",`On it — checking: ${taskLabel}${clean.length>72?"…":""}`,"");pending.classList.add("typing");const progressId=crypto.randomUUID();void saveChatHistory();let progressTimer=null,progressBusy=false;
 try{let r,d,attempt=0;progressTimer=setInterval(async()=>{if(progressBusy||!activeRequest)return;progressBusy=true;try{const snapshot=await api("/api/agent-progress?id="+encodeURIComponent(progressId));const p=snapshot.progress;if(p){const done=Number(p.completed||0),failed=Number(p.failed||0),total=Number(p.planned||0);const workers=(p.agents||p.workers||[]).map(w=>`${w.role} [${w.status}]${w.parent?" ← "+w.parent:""}`).join(" · ");const liveEvents=(p.events||[]).slice(-14).map(e=>`[${new Date(e.at).toLocaleTimeString()}] ${e.message}`).join("\n");pending.textContent=`${p.message||"JARVIS is coordinating specialists"}\n${done}/${total} completed · ${failed} failed · ${(p.agents||[]).length} agents · ${(p.agents||[]).filter(a=>a.parent).length} child agents\n${workers}\n\nLIVE LOG\n${liveEvents}`;messages.scrollTop=messages.scrollHeight;const stats=$("#agentStats");if(stats&&p.stage==="complete")stats.textContent=`Last run: ${done} completed, ${failed} failed, ${p.duration_ms||p.elapsed_ms} ms elapsed.`;}}catch{}finally{progressBusy=false}},900);while(true){activeRequest=new AbortController();const timeout=setTimeout(()=>activeRequest?.abort(),120000);try{r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json","X-JARVIS-Device":deviceId},body:JSON.stringify({messages:history.slice(-8),chatPreferences,progressId,voiceMode:fromCall===true}),signal:activeRequest.signal});clearTimeout(timeout);if(r.ok)break;d=await r.json().catch(()=>({}));const transient=[408,429,500,502,503,504].includes(r.status);if(!transient||attempt>=2)throw Error(d.error||`AI service unavailable (${r.status})`)}catch(err){clearTimeout(timeout);if(err.name==="AbortError"&&attempt<2){attempt++;await new Promise(resolve=>setTimeout(resolve,700*attempt));continue}if(err.name==="TypeError"&&attempt<2){attempt++;await new Promise(resolve=>setTimeout(resolve,700*attempt));continue}throw err}attempt++;await new Promise(resolve=>setTimeout(resolve,700*attempt))}
 let reply="",generatedMedia=null;
 if(r.headers.get("content-type")?.includes("text/event-stream")&&r.body){
  const reader=r.body.getReader(),decoder=new TextDecoder();let buffer="";
  while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const parts=buffer.split(/\r?\n/);buffer=parts.pop()||"";for(const line of parts){if(!line.startsWith("data:"))continue;const raw=line.slice(5).trim();if(!raw||raw==="[DONE]")continue;try{const item=JSON.parse(raw);const token=item.response??item.choices?.[0]?.delta?.content??"";if(token){reply+=token;pending.textContent=reply;pending.classList.remove("typing");messages.scrollTop=messages.scrollHeight}}catch{}}}
 }else{const d=await r.json();reply=typeof d.reply==="string"?d.reply:typeof d.response==="string"?d.response:typeof d.output_text==="string"?d.output_text:"";if(d.imageData){generatedMedia=document.createElement("img");generatedMedia.src=d.imageData;generatedMedia.alt="Image generated by JARVIS";generatedMedia.className="chat-generated-media"}if(d.videoUrl){generatedMedia=document.createElement("video");generatedMedia.src=d.videoUrl;generatedMedia.controls=true;generatedMedia.playsInline=true;generatedMedia.className="chat-generated-media"}if(d.stats){const stats=$("#agentStats");if(stats)stats.textContent="Last run: "+(d.stats.completed||0)+" completed, "+(d.stats.failed||0)+" failed, "+(d.stats.duration_ms||0)+" ms elapsed.";}if(!reply.trim())throw Error(d.error||d.message||"JARVIS could not produce an answer. Please try again.");}
 if(!reply.trim())throw Error("JARVIS could not produce an answer. Please try again.");history.push({role:"assistant",content:reply});lastAssistantReply=reply;pending.textContent=reply;if(generatedMedia)pending.append(generatedMedia);pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent=timeLabel();addAgentFeedback(pending);await saveChatHistory();if(callActive){clearTimeout(thinkingSpeechTimer);if(assistantSpeaking)stopVoiceOutput();if(/\bwho (created|made|founded) you\b|\bwho is your (creator|founder)\b/i.test(history.at(-2)?.content||""))setCallState("Creator identified","Popcorn (PopcornParty) is my creator and founder.");updateTranscript("JARVIS",reply);speak(reply)}}
 catch(e){clearTimeout(thinkingSpeechTimer);pending.textContent=e.message;pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent="CONNECTION STATUS";history.pop();const statusMatch=e.message.match(/HTTP (\d{3})/);const httpStatus=statusMatch?Number(statusMatch[1]):null;const eventType=e.name==="AbortError"||/timed out|timeout/i.test(e.message)?"timeout":httpStatus>=500?"server_error":httpStatus>=400?"client_error":/could not produce|no usable answer/i.test(e.message)?"empty_reply":"network_error";api("/api/runtime-events",{method:"POST",body:JSON.stringify({eventType,stage:"chat_request",httpStatus})}).catch(()=>{});if(callActive){updateTranscript("JARVIS",e.message);setCallState("Listening…","");startRecognition()}}
 finally{clearTimeout(thinkingSpeechTimer);clearInterval(progressTimer);activeRequest=null;setBusy(false)}
}
form.addEventListener("submit",e=>{e.preventDefault();sendMessage(promptBox.value)});promptBox.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit()}});promptBox.addEventListener("input",()=>{promptBox.style.height="auto";promptBox.style.height=Math.min(promptBox.scrollHeight,140)+"px"});
$("#clearChat").addEventListener("click",async()=>{if(!confirm("Clear the saved conversation on this device?"))return;activeRequest?.abort();activeRequest=null;setBusy(false);history=[];chatPreferences=[];lastAssistantReply="";stopVoiceOutput();messages.replaceChildren();addMessage("assistant","Session cleared. Ready for your next instruction.","SYSTEM");try{await api("/api/chat-history",{method:"DELETE"});}catch(error){addMessage("assistant","The conversation was cleared on screen, but the saved copy could not be deleted: "+error.message,"SAVE ERROR");}});
$("#settingsButton").addEventListener("click",()=>$("#settingsDialog").showModal());$("#githubConnectSettings").addEventListener("click",()=>{window.location.href="/api/auth/github"});$("#settingsClose").addEventListener("click",()=>$("#settingsDialog").close());$("#githubDisconnectSettings").addEventListener("click",async()=>{try{await api("/api/auth/logout",{method:"POST"});$("#settingsDialog").close();const connected=await refreshAuth();if(connected)await loadChatHistory()}catch(e){addMessage("assistant",e.message)}});
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===b));["assistant","research","memory","code","train","agents"].forEach(v=>$("#"+v+"View").classList.toggle("hidden",b.dataset.view!==v));if(b.dataset.view==="memory")loadMemories();if(b.dataset.view==="code")loadRepositories();if(b.dataset.view==="train")window.dispatchEvent(new Event("jarvis:show-train"));if(b.dataset.view==="agents")window.dispatchEvent(new Event("jarvis:show-agents"))}));
function stopRecognition(){
 recognitionWanted=false;clearTimeout(restartTimer);clearTimeout(voiceSilenceTimer);
 if(recognition){const old=recognition;recognition=null;try{old.onend=null;old.stop()}catch{}}
}
function pauseRecognition(){
 recognitionWanted=true;clearTimeout(restartTimer);clearTimeout(voiceSilenceTimer);voiceFinalText="";voiceInterimText="";
 if(recognition){const old=recognition;recognition=null;try{old.onend=null;old.stop()}catch{}}
}
function startRecognition(){
 if(!callActive||micMuted||assistantSpeaking||recognition)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){setCallState("Voice unavailable","This browser doesn't support speech recognition. Use the text box instead.");return}
 recognitionWanted=true;
 const rec=new SR();recognition=rec;rec.lang="en-GB";rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
 rec.onstart=()=>{if(callActive&&!assistantSpeaking)setCallState("Listening…","")};
 rec.onresult=e=>{
  if(assistantSpeaking)return;
  let interim="";
  for(let i=e.resultIndex;i<e.results.length;i++){
   const result=e.results[i],transcript=result[0]?.transcript||"";
   if(result.isFinal){voiceFinalText+=(voiceFinalText?" ":"")+transcript.trim();voiceInterimText=""}
   else interim+=" "+transcript;
  }
  if(interim.trim())voiceInterimText=interim.trim();
  const visible=(voiceFinalText+" "+voiceInterimText).trim();
  if(visible){
   $("#voiceSubtitle").textContent=visible;
   clearTimeout(voiceSilenceTimer);
   voiceSilenceTimer=setTimeout(()=>{
    const chunk=(voiceFinalText||voiceInterimText).trim();
    voiceFinalText="";voiceInterimText="";
    if(chunk&&callActive&&!activeRequest)voiceQueue=voiceQueue.then(()=>callActive&&!activeRequest?sendMessage(chunk,{fromCall:true}):undefined).catch(()=>{});
   },1400);
  }
 };
 rec.onerror=e=>{
  if(e.error==="not-allowed"||e.error==="service-not-allowed"){
   recognitionWanted=false;setCallState("Microphone permission needed","Allow microphone access for this site in your browser settings.");callActive=false;$("#voiceDialog").close();
  }else if(e.error==="audio-capture")setCallState("Microphone unavailable","Check that your microphone is connected and permitted.");
 };
 rec.onend=()=>{
  if(recognition===rec)recognition=null;
  if((voiceFinalText||voiceInterimText).trim()&&callActive&&!activeRequest){
   clearTimeout(voiceSilenceTimer);const chunk=(voiceFinalText||voiceInterimText).trim();voiceFinalText="";voiceInterimText="";
   voiceQueue=voiceQueue.then(()=>callActive&&!activeRequest?sendMessage(chunk,{fromCall:true}):undefined).catch(()=>{});
  }
  if(callActive&&recognitionWanted&&!assistantSpeaking&&!micMuted){clearTimeout(restartTimer);restartTimer=setTimeout(()=>{if(callActive&&!recognition&&!assistantSpeaking&&!micMuted)startRecognition()},350)}
 };
 try{rec.start()}catch{if(recognition===rec)recognition=null;clearTimeout(restartTimer);restartTimer=setTimeout(startRecognition,500)}
}
function updateMicButton(){const b=$("#voiceMute");if(!b)return;b.textContent=micMuted?"UNMUTE MIC":"MUTE MIC";b.classList.toggle("muted",micMuted);b.setAttribute("aria-pressed",String(micMuted))}
function endCall(){callActive=false;clearTimeout(thinkingSpeechTimer);micMuted=false;updateMicButton();stopRecognition();clearTimeout(restartTimer);clearTimeout(voiceSilenceTimer);voiceFinalText="";voiceInterimText="";voiceQueue=Promise.resolve();stopVoiceOutput();$("#voiceDialog").close();$("#voiceButton").classList.remove("active");$("#voiceButton").setAttribute("aria-pressed","false")}
$("#voiceButton").addEventListener("click",()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){addMessage("assistant","Voice calling isn't supported in this browser. Try a browser with speech recognition, or use text chat.");return}callActive=true;voiceFinalText="";voiceInterimText="";const AC=window.AudioContext||window.webkitAudioContext;if(AC){try{voiceAudioContext=voiceAudioContext||new AC();voiceAudioContext.resume().catch(()=>{})}catch{}}micMuted=false;updateMicButton();$("#voiceTranscript").replaceChildren();$("#voiceButton").classList.add("active");$("#voiceButton").setAttribute("aria-pressed","true");$("#voiceDialog").showModal();setCallState("Connecting…","Starting the iPhone voice and microphone.");let micStarted=false;const beginMic=()=>{if(micStarted||!callActive)return;micStarted=true;startRecognition()};const greeting=speakWithBrowserVoice("JARVIS is ready.");const greetingFallback=setTimeout(beginMic,2500);greeting.then(()=>{clearTimeout(greetingFallback);if(callActive&&!assistantSpeaking)setCallState("Listening…","");beginMic()}).catch(()=>{clearTimeout(greetingFallback);if(callActive)setCallState("Voice unavailable","Your iPhone browser did not play the greeting. The microphone is still active.");beginMic()});});
$("#voiceClose").addEventListener("click",endCall);$("#voiceHangup").addEventListener("click",endCall);$("#voiceMute").addEventListener("click",()=>{micMuted=!micMuted;updateMicButton();if(micMuted){pauseRecognition();setCallState("Microphone muted","Tap UNMUTE MIC when you want to speak.")}else if(callActive&&!assistantSpeaking){setCallState("Listening…","");startRecognition()}});
$("#speakButton").addEventListener("click",()=>{voiceOutputEnabled=!voiceOutputEnabled;$("#speakButton").classList.toggle("active",voiceOutputEnabled);$("#speakButton").setAttribute("aria-pressed",String(voiceOutputEnabled));$("#speakButton .button-label").textContent=voiceOutputEnabled?"VOICE ON":"VOICE OFF";if(!voiceOutputEnabled){stopVoiceOutput()}});
$("#stopSpeech").addEventListener("click",()=>{stopVoiceOutput();if(callActive){if(micMuted)setCallState("Microphone muted","Tap UNMUTE MIC when you want to speak.");else{setCallState("Listening…","");startRecognition();}}});

function showResult(el,text){el.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent=text;el.append(p)}
async function api(url,options={}){const r=await fetch(url,{...options,headers:{"Content-Type":"application/json","X-JARVIS-Device":deviceId,...(options.headers||{})}});const raw=await r.text();let d={};try{d=raw?JSON.parse(raw):{}}catch{}if(!r.ok){const detail=typeof d.error==="string"?d.error:typeof d.message==="string"?d.message:raw.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,240);const error=Error((detail||"Request failed")+" (HTTP "+r.status+")");error.code=d.code;error.retryable=d.retryable===true;throw error}return d}
async function refreshAuth(){try{const d=await api("/api/auth/me");const connected=Boolean(d.connected&&String(d.login||"").toLowerCase()==="popcornparty");$("#githubState").textContent=connected?"CONNECTED":"NOT LINKED";$("#authGate").classList.toggle("hidden",connected);return connected}catch{$("#githubState").textContent="NOT CONFIGURED";$("#authGate").classList.remove("hidden");return false}}
$("#authGateConnect").addEventListener("click",()=>{window.location.href="/api/auth/github"});
$("#researchForm").addEventListener("submit",async e=>{e.preventDefault();const q=$("#researchQuery").value.trim(),out=$("#researchResults");if(!q)return;showResult(out,"Searching public web results…");try{const d=await api("/api/research?q="+encodeURIComponent(q));out.replaceChildren();if(!d.results.length){showResult(out,"No results found. Try a different search phrase.");return}for(const item of d.results){const card=document.createElement("article");card.className="result-card";const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=item.title||item.url;const p=document.createElement("p");p.textContent=item.snippet||"Open the source to inspect its contents.";const url=document.createElement("small");url.textContent=item.url;card.append(a,p,url);out.append(card)}}catch(err){showResult(out,err.message)}});
async function loadMemories(){const list=$("#memoryList");showResult(list,"Loading saved memories…");try{const d=await api("/api/memory");list.replaceChildren();if(!d.items.length){showResult(list,"No saved memories yet.");return}for(const item of d.items){const card=document.createElement("article");card.className="result-card";const p=document.createElement("p");p.textContent=item.content;const b=document.createElement("button");b.className="control-button";b.textContent="DELETE";b.addEventListener("click",async()=>{try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({id:item.id})});loadMemories()}catch(e){p.textContent=e.message}});card.append(p,b);list.append(card)}}catch(e){showResult(list,e.message)}}
$("#saveMemory").addEventListener("click",async()=>{const input=$("#memoryInput"),content=input.value.trim();if(!content)return;try{await api("/api/memory",{method:"POST",body:JSON.stringify({content})});input.value="";await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});
$("#deleteAllMemories").addEventListener("click",async()=>{if(!confirm("Delete every saved JARVIS memory for this device?"))return;try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({all:true})});await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});

async function loadRepositories(){const select=$("#repoSelect");select.replaceChildren(new Option("Loading authorised repositories…",""));try{const d=await api("/api/github/repos");select.replaceChildren(new Option("Choose a repository",""));for(const r of d.repos||[])select.add(new Option((r.private?"🔒 ":"")+r.full_name,r.full_name));if(!d.repos?.length)select.replaceChildren(new Option("No repositories found",""))}catch(e){select.replaceChildren(new Option(e.message,""))}}
$("#loadCodeFile").addEventListener("click",async()=>{const repo=$("#repoSelect").value,path=$("#filePath").value.trim();if(!repo||!path){$("#codeStatus").textContent="Choose a repository and enter a file path.";return}$("#codeStatus").textContent="Loading file…";try{const d=await api("/api/github/file?repo="+encodeURIComponent(repo)+"&path="+encodeURIComponent(path));$("#codeEditor").value=d.content;loadedFileSha=d.sha;loadedFileRepo=repo;loadedFilePath=path;$("#codeStatus").textContent="Loaded "+d.path+" from "+d.repo;$("#codeResult").replaceChildren()}catch(e){$("#codeStatus").textContent=e.message}});

$("#selfImproveCode").addEventListener("click",async()=>{
 const goal=window.prompt("What should JARVIS inspect and improve?","Find bugs, improve reliability and usability, and add regression tests.");
 if(!goal||goal.trim().length<8)return;
 const button=$("#selfImproveCode"),status=$("#codeStatus");
 button.disabled=true;status.textContent="JARVIS is inspecting its repository and preparing a safe draft…";
 try{
  const result=await api("/api/github/self-improve",{method:"POST",body:JSON.stringify({repo:"PopcornParty/jarvis",goal:goal.trim()})});
  status.textContent="Draft created. GitHub Actions will run the tests.";
  const link=document.createElement("a");link.href=result.pull_request;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Review JARVIS improvement PR #"+result.number;
  const summary=document.createElement("p");summary.className="tool-help";summary.textContent=result.summary+" · Files: "+result.files.join(", ");
  $("#codeResult").replaceChildren(summary,link);
 }catch(error){status.textContent="JARVIS could not safely prepare an update: "+error.message}
 finally{button.disabled=false}
});


const AUTO_STATE_KEY="jarvis_auto_improve_state";
let autoRunning=false,autoPaused=false,autoStopRequested=false,autoCycle=0,autoStats={cycles:0,prs:0,agent:0,failed:0,agentRuns:0,instructionUpdates:0,researchSources:0},autoLog=[];
function readAutoState(){try{const s=JSON.parse(localStorage.getItem(AUTO_STATE_KEY)||"{}");autoStats={...autoStats,...(s.stats||{})};autoLog=Array.isArray(s.log)?s.log.slice(-30):[];}catch{}}
function saveAutoState(){try{localStorage.setItem(AUTO_STATE_KEY,JSON.stringify({stats:autoStats,log:autoLog,updatedAt:Date.now()}))}catch{}}
function renderAuto(){
 $("#autoCycles").textContent=autoStats.cycles;$("#autoPrs").textContent=autoStats.prs;$("#autoFailed").textContent=autoStats.failed;
 $("#autoAgentRuns").textContent=autoStats.agentRuns;$("#autoInstructionUpdates").textContent=autoStats.instructionUpdates;$("#autoResearchSources").textContent=autoStats.researchSources;
 $("#autoProgressBar").style.width=autoRunning?(autoPaused?"8%":"100%"):"0%";
 $("#autoOrb").classList.toggle("active",autoRunning&&!autoPaused);
 $("#autoStart").disabled=autoRunning;
 $("#autoPause").disabled=!autoRunning;$("#autoPause").textContent=autoPaused?"RESUME":"PAUSE";
 $("#autoStop").disabled=!autoRunning;
 const log=$("#autoLog");log.replaceChildren();
 if(!autoLog.length){const p=document.createElement("p");p.className="tool-help";p.textContent="Autonomous research, specialist activity, tests and automatic update links will appear here.";log.append(p)}
 for(const item of autoLog){const row=document.createElement("div");row.className="auto-log-item";const title=document.createElement("b");title.textContent=item.title;const detail=document.createElement("p");detail.textContent=item.detail;const time=document.createElement("small");time.textContent=item.time;row.append(title,detail,time);if(item.url){const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open update PR #"+item.number;row.append(a)}log.append(row)}
}
function logAuto(title,detail,url="",number=""){autoLog.push({title,detail,url,number,time:new Date().toLocaleTimeString()});autoLog=autoLog.slice(-100);saveAutoState();renderAuto()}
async function loadAutoUpdateHistory(){
 const host=$("#autoUpdates");if(!host)return;
 host.replaceChildren();const loading=document.createElement("p");loading.className="tool-help";loading.textContent="Loading merged JARVIS updates…";host.append(loading);
 try{
  const data=await api("/api/github/self-improve"),updates=data.updates||[];host.replaceChildren();
  if(!updates.length){const empty=document.createElement("p");empty.className="tool-help";empty.textContent="No automatically merged JARVIS updates yet.";host.append(empty);return;}
  for(const item of updates){
   const row=document.createElement("div");row.className="auto-log-item";
   const title=document.createElement("b");title.textContent="#"+item.number+" · "+item.title;
   const summary=document.createElement("p");summary.textContent=item.summary||"Verified self-improvement update.";
   const time=document.createElement("small");time.textContent="Merged "+new Date(item.merged_at).toLocaleString();
   const link=document.createElement("a");link.href=item.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="View merged update";
   row.append(title,summary,time,link);host.append(row);
  }
 }catch(error){host.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent="Update history unavailable: "+error.message;host.append(p);}
}
$("#refreshAutoUpdates")?.addEventListener("click",loadAutoUpdateHistory);
document.querySelector('.nav-item[data-view="code"]')?.addEventListener("click",loadAutoUpdateHistory);

function waitIfPaused(){return new Promise(resolve=>{const poll=()=>{if(!autoPaused||autoStopRequested){resolve();return}setTimeout(poll,500)};poll()})}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function runAutoImprovement(){
 if(autoRunning)return;
 autoRunning=true;autoPaused=false;autoStopRequested=false;renderAuto();
 logAuto("Autonomous improvement team started","JARVIS will inspect its live repository, research current guidance, run a flat team of real specialist models, write code and regression tests, then wait for CI-gated automatic deployment. It repeats until STOP.");
 try{
  while(!autoStopRequested){
   await waitIfPaused();if(autoStopRequested)break;
   autoCycle++;$("#autoStatus").textContent="Cycle "+autoCycle+": discovering the next worthwhile improvement…";
   logAuto("Cycle "+autoCycle+" · Inspecting repository","Reading the current repository tree and selecting safe source files.");
   logAuto("Research phase started","The server is beginning external research, independent specialist reviews and implementation. Live server events will appear below.");
   let progressTimer=null,progressBusy=false,seenProgress=0;const progressId=crypto.randomUUID();
   progressTimer=setInterval(async()=>{if(progressBusy)return;progressBusy=true;try{const snapshot=await api("/api/agent-progress?id="+encodeURIComponent(progressId));const p=snapshot.progress;if(p){for(const event of (p.events||[])){if(event.sequence>seenProgress){seenProgress=event.sequence;logAuto(event.stage,event.message);}}}}catch{}finally{progressBusy=false}},900);
   let trainingPoll=null,trainingBusy=false,trainingSeen=0;
   const trainingRunId=crypto.randomUUID();
   try{
    logAuto("Self-audit and prompt improvement started","All enabled specialist agents are reviewing the live JARVIS code, identifying defects and updating their persistent specialist playbooks. The Master prompt is independently reviewed before it is saved.");
    trainingPoll=setInterval(async()=>{if(trainingBusy)return;trainingBusy=true;try{const snapshot=await api("/api/self-training");for(const event of (snapshot.events||[])){if(Number(event.sequence)>trainingSeen){trainingSeen=Number(event.sequence);logAuto("TRAINING · "+event.stage,event.message);}}}catch(error){logAuto("Training status retry",error.message)}finally{trainingBusy=false}},2500);
    const training=await api("/api/self-training",{method:"POST",body:JSON.stringify({runId:trainingRunId})});
    if(trainingPoll){clearInterval(trainingPoll);trainingPoll=null;}
    autoStats.agentRuns+=Number(training.agents_trained||0)+Number(training.agents_failed||0);
    autoStats.researchSources+=Number(training.sources_found)||0;
    logAuto("Master prompt improved and reviewed",training.summary+" · Prompt v"+training.version+" · Independent score "+training.quality_score+"/10 · "+training.agents_trained+" specialists succeeded, "+training.agents_failed+" failed.");
    logAuto("Code audit starting","The specialist team is now searching the current GitHub repository for reproducible bugs and the highest-value safe fix. It will implement source and regression-test changes.");
    if(autoStopRequested){
     logAuto("STOP REQUESTED","Prompt and specialist training finished. STOP was pressed, so no new GitHub code change was started.");
     $("#autoStatus").textContent="Stopped after the current prompt-training phase. No code update was started.";
    }else{
    const result=await api("/api/github/self-improve",{method:"POST",body:JSON.stringify({repo:"PopcornParty/jarvis",autonomous:true,progressId})});
    autoStats.cycles++;
    if(result.pull_request&&!result.pending)autoStats.prs++;
    const teamList=result.agents||[];autoStats.agentRuns+=teamList.length;autoStats.researchSources+=Number(result.research_count)||0;
    const instructionFiles=(result.files||[]).filter(path=>["functions/lib/agents.js","functions/lib/knowledge.js","functions/lib/principal.js","functions/lib/specialists.js","public/agents.js","functions/api/chat.js"].includes(path));
    autoStats.instructionUpdates+=instructionFiles.length;if(instructionFiles.length)autoStats.agent++;
    const team=teamList.map(agent=>typeof agent==="string"?agent:(agent.role||"Specialist")+" ("+(agent.model||"model unavailable")+") "+(agent.status||"")).join(", ");
    if(team)logAuto("Specialist model results",team);
    logAuto(result.pending?"Waiting for CI / automatic deployment":result.pull_request?"Verified update queued":"Improvement cycle complete",(result.category||"Update")+": "+(result.goal||result.summary)+" · "+(result.research_count||0)+" web sources · "+team,result.pull_request,result.number);
    $("#autoStatus").textContent=result.pending?"Waiting for the previous update to pass CI and auto-merge.":result.pull_request?"Update #"+result.number+" is being tested and will merge automatically only if all checks pass.":"No safe code proposal was created.";
    }
   }catch(error){
    autoStats.failed++;logAuto("Cycle "+autoCycle+" failed",error.message+" · The existing saved prompt and live code remain unchanged unless their independent checks passed.");$("#autoStatus").textContent="Cycle "+autoCycle+" encountered an issue: "+error.message;
   }finally{if(trainingPoll)clearInterval(trainingPoll);if(progressTimer)clearInterval(progressTimer)}
   saveAutoState();renderAuto();
   if(!autoStopRequested){await delay(12000);await waitIfPaused()}
  }
  $("#autoStatus").textContent="Stopped safely after the current improvement request. Any update already queued will continue through automated checks.";
  logAuto("Run stopped","No further improvement cycles will start; queued updates continue through their test and deployment pipeline.");
 }finally{autoRunning=false;autoPaused=false;autoStopRequested=false;renderAuto()}
}
readAutoState();renderAuto();
$("#autoStart").addEventListener("click",runAutoImprovement);
$("#autoPause").addEventListener("click",()=>{if(!autoRunning)return;autoPaused=!autoPaused;$("#autoStatus").textContent=autoPaused?"Paused after the current request.":"Resuming autonomous improvement.";renderAuto()});
$("#autoStop").addEventListener("click",()=>{autoStopRequested=true;autoPaused=false;$("#autoStatus").textContent="Stopping after the current request finishes…";renderAuto()});
$("#autoClearLog").addEventListener("click",()=>{if(!confirm("Clear the saved improvement activity log?"))return;autoLog=[];saveAutoState();renderAuto()});

$("#submitCodeChange").addEventListener("click",async()=>{const repo=$("#repoSelect").value,path=$("#filePath").value.trim(),content=$("#codeEditor").value;if(!repo||!path||!content||!loadedFileSha||repo!==loadedFileRepo||path!==loadedFilePath){$("#codeStatus").textContent="Open the exact file you want to change before proposing an edit.";return}if(!confirm("Submit this file as a new branch and draft pull request in "+repo+"? Nothing will be merged automatically."))return;$("#submitCodeChange").disabled=true;$("#codeStatus").textContent="Creating branch and draft pull request…";try{const d=await api("/api/github/change",{method:"POST",body:JSON.stringify({repo,path,content,expectedSha:loadedFileSha,approved:true})});$("#codeStatus").textContent="Draft pull request created.";const a=document.createElement("a");a.href=d.pull_request;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open draft pull request #"+d.number;$("#codeResult").replaceChildren(a)}catch(e){$("#codeStatus").textContent=e.message}finally{$("#submitCodeChange").disabled=false}});


// One-click full self-improvement: train specialists + master prompt, then update real GitHub code.
const fullImproveButton=$("#runFullSelfImprove");
if(fullImproveButton){
 const fullStatus=$("#fullImproveStatus"),fullLog=$("#fullImproveLog");let fullRunActive=false,fullRequestInFlight=false,fullSeenSequence=0,fullLatestStage="Waiting for JARVIS to report its current stage.",fullLastMessage="No progress has been recorded yet.",fullPollBusy=false;
 function cleanProviderError(value){return String(value||"").replace(/(?:CLOUDFLARE_AI_QUOTA_EXHAUSTED:\s*){2,}/g,"CLOUDFLARE_AI_QUOTA_EXHAUSTED: ").replace(/\s+/g," ").trim();}
 function fullLogLine(title,detail,href){const row=document.createElement("div");row.className="auto-log-item";const heading=document.createElement("b");heading.textContent=title;const body=document.createElement("p");body.textContent=detail;row.append(heading,body);if(href){const a=document.createElement("a");a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open GitHub update";row.append(a)}fullLog.append(row);while(fullLog.children.length>100)fullLog.firstChild.remove()}
 async function refreshFullTraining(heartbeat=false){
  if(fullPollBusy)return;fullPollBusy=true;
  try{
   const data=await api("/api/self-training"),run=data.latest_run;
   for(const event of (data.events||[])){if(Number(event.sequence)>fullSeenSequence){fullSeenSequence=Number(event.sequence);fullLatestStage=event.stage;fullLastMessage=event.message;fullLogLine(event.stage,event.message);}}
   if(run){
    $("#fullImproveAgents").textContent=String(run.agents_trained||0)+" / "+String((run.agents_trained||0)+(run.agents_failed||0));
    $("#fullImproveSources").textContent=String(run.sources_found||0);
    if(run.prompt_version)$("#fullImproveVersion").textContent="v"+String(run.prompt_version);
    if(run.status==="running"){
     fullRunActive=true;fullImproveButton.disabled=true;$("#fullImproveOrb").classList.add("active");
     fullStatus.textContent="SELF-TRAINING ACTIVE · "+fullLatestStage+" · Last server update "+new Date((data.events||[]).at(-1)?.created_at||run.created_at).toLocaleTimeString()+".";
     if(heartbeat)fullLogLine("10-SECOND STATUS UPDATE","JARVIS is still processing the active run. Current phase: "+fullLatestStage+". Latest detailed server report: "+fullLastMessage+". The next report will appear when another phase completes or in 10 seconds.");
    }else if(!fullRequestInFlight&&fullRunActive){
     fullRunActive=false;fullImproveButton.disabled=false;$("#fullImproveOrb").classList.remove("active");
     fullStatus.textContent=run.status==="completed"?"TRAINING RESTORED · "+(run.summary||"The saved training run completed."):"PREVIOUS RUN "+String(run.status||"ended").toUpperCase()+" · "+cleanProviderError(run.summary||"The run is no longer active.");
     if(run.status==="failed")fullLogLine("PREVIOUS RUN FAILED",cleanProviderError(run.summary||"The saved run failed."));
    }else if(!fullRequestInFlight&&run.status!=="running"){
     fullRunActive=false;fullImproveButton.disabled=false;$("#fullImproveOrb").classList.remove("active");
     fullStatus.textContent="LATEST RUN · "+String(run.status||"unknown").toUpperCase()+" · "+cleanProviderError(run.summary||"No saved summary.");
    }
   }
  }catch(error){if(heartbeat)fullLogLine("STATUS CHECK","Could not refresh the saved run yet: "+error.message+". JARVIS will retry on the next 10-second check.");}
  finally{fullPollBusy=false}
 }
 fullImproveButton.addEventListener("click",async()=>{
  if(fullRunActive)return;fullRunActive=true;fullRequestInFlight=true;fullImproveButton.disabled=true;fullLog.replaceChildren();fullSeenSequence=0;
  $("#fullImproveOrb").classList.add("active");$("#fullImproveAgents").textContent="…";$("#fullImproveSources").textContent="…";$("#fullImproveVersion").textContent="…";$("#fullImproveCode").textContent="…";
  const runId=crypto.randomUUID(),progressId=crypto.randomUUID();let progressTimer=null,progressBusy=false,seenSequence=0,trainingPoll=null;
  try{
   fullStatus.textContent="PHASE 1/2 · Researching, training every enabled specialist and improving the Master prompt…";
   fullLogLine("SELF-TRAINING STARTED","JARVIS is auditing repository code, researching current guidance, training enabled specialist profiles, benchmarking models and independently reviewing its new Master prompt.");
   await refreshFullTraining(false);
   trainingPoll=setInterval(()=>refreshFullTraining(true),10000);
   const training=await api("/api/self-training",{method:"POST",body:JSON.stringify({runId})});
   if(trainingPoll){clearInterval(trainingPoll);trainingPoll=null;}
   await refreshFullTraining(false);
   $("#fullImproveAgents").textContent=String(training.agents_trained)+" / "+String(training.agents_trained+training.agents_failed);
   $("#fullImproveSources").textContent=String(training.sources_found);
   $("#fullImproveVersion").textContent="v"+String(training.version);
   fullLogLine("TRAINING COMPLETE",training.summary+" Independent prompt quality score: "+training.quality_score+"/10. Specialists trained: "+training.agents_trained+"; failed: "+training.agents_failed+".");
   if(training.agents_failed>0)fullLogLine("TRAINING WARNING",training.agents_failed+" specialist(s) failed. Their failures are recorded; continuing with the successful training results.");
   fullStatus.textContent="PHASE 2/2 · Master prompt saved. JARVIS is now auditing and changing its actual GitHub source code…";
   fullLogLine("GITHUB CODE AUDIT STARTED","The autonomous coding team is selecting a safe improvement, implementing it and requesting CI-gated automatic merge.");
   progressTimer=setInterval(async()=>{if(progressBusy)return;progressBusy=true;try{const snap=await api("/api/agent-progress?id="+encodeURIComponent(progressId));const p=snap.progress;for(const event of (p?.events||[])){if(event.sequence>seenSequence){seenSequence=event.sequence;fullLogLine(event.stage,event.message);}}}catch{}finally{progressBusy=false}},1200);
   const code=await api("/api/github/self-improve",{method:"POST",body:JSON.stringify({repo:"PopcornParty/jarvis",autonomous:true,progressId})});
   if(progressTimer){clearInterval(progressTimer);progressTimer=null;}
   if(code.pending){$("#fullImproveCode").textContent="WAITING";fullStatus.textContent="TRAINING COMPLETE · An earlier code update is still awaiting CI. No duplicate update was created.";fullLogLine("CODE UPDATE WAITING",code.summary,code.pull_request);return;}
   if(!code.pull_request)throw Error("Training completed, but JARVIS did not create a GitHub code update.");
   $("#fullImproveCode").textContent="CI PENDING";fullLogLine("CODE UPDATE CREATED","PR #"+code.number+": "+code.goal+". Files: "+(code.files||[]).join(", ")+". Waiting for automated checks and merge.",code.pull_request);
   fullStatus.textContent="TRAINING COMPLETE · GitHub PR #"+code.number+" is waiting for CI and automatic merge. SUCCESS will appear only after merge is confirmed.";
   let merged=false;
   for(let attempt=0;attempt<18;attempt++){
    await new Promise(resolve=>setTimeout(resolve,10000));
    const history=await api("/api/github/self-improve");
    const found=(history.updates||[]).find(item=>Number(item.number)===Number(code.number));
    if(found){merged=true;$("#fullImproveCode").textContent="MERGED";fullStatus.textContent="SUCCESS · Training completed and GitHub update #"+code.number+" was merged after CI.";fullLogLine("SUCCESS","JARVIS trained its specialists, improved its Master prompt and merged its tested code update.",found.url);break;}
   }
   if(!merged){$("#fullImproveCode").textContent="CI PENDING";fullStatus.textContent="TRAINING COMPLETE · Code update #"+code.number+" is still awaiting CI/merge. The page has not reported SUCCESS prematurely.";fullLogLine("AWAITING CI","The update remains queued. Check the GitHub PR for the latest workflow status.",code.pull_request);}
  }catch(error){
   if(String(error.message).includes("HTTP 409")){
    fullStatus.textContent="CONNECTED TO EXISTING RUN · Restoring its saved activity instead of starting a duplicate.";
    fullLogLine("EXISTING RUN FOUND","JARVIS already has an active training run. Its saved progress is being restored below.");
    await refreshFullTraining(false);
   }else if(error.code==="AI_QUOTA_EXHAUSTED"||String(error.message).includes("CLOUDFLARE_AI_QUOTA_EXHAUSTED")){
    fullStatus.textContent="PAUSED · AI QUOTA EXHAUSTED · No further model calls were launched. Retry after the daily reset.";
    fullLogLine("PAUSED · PROVIDER QUOTA",error.message);
    $("#fullImproveCode").textContent="PAUSED";
   }else{fullStatus.textContent="FAILED · "+error.message;fullLogLine("FAILED",error.message);if($("#fullImproveCode").textContent==="—")$("#fullImproveCode").textContent="FAILED";}
  }
  finally{if(progressTimer)clearInterval(progressTimer);if(trainingPoll)clearInterval(trainingPoll);fullRequestInFlight=false;if(!fullRunActive){fullImproveButton.disabled=false;$("#fullImproveOrb").classList.remove("active");}}
 });
 refreshFullTraining(false);
 setInterval(()=>refreshFullTraining(true),10000);
}

const evidenceCycleButton=$("#runEvidenceCycle");
if(evidenceCycleButton){
 evidenceCycleButton.addEventListener("click",async()=>{
  evidenceCycleButton.disabled=true;
  const status=$("#autoStatus");
  if(status)status.textContent="Running the independent benchmark, reviewing saved feedback and assigning specialist checks…";
  try{
   const result=await api("/api/improvement-cycle",{method:"POST",body:JSON.stringify({})});
   const m=result.metrics||{},d=result.decision||{};
   const learned=(result.skillLearning||[]).map(x=>x.skill+": "+x.helpful_count+" helpful / "+x.needs_work_count+" needs work").join("; ");const skillScores=(m.skillBenchmarks||[]).map(x=>x.skill+" "+(x.passRate===null?"—":Math.round(x.passRate*100)+"%")+(x.trend!=="unknown"?" ("+x.trend+")":"")).join(", ");const summary="Benchmark "+m.benchmarkPassed+"/"+m.benchmarkCases+" passed · feedback "+m.helpfulCount+" helpful / "+m.needsWorkCount+" needs work · "+(d.promotion||"blocked")+(skillScores?" · skill tests: "+skillScores:"")+(learned?" · feedback: "+learned:"");
   const runtime=result.runtimeEvidence||{};const runtimeSummary=" · D1 runtime: "+(runtime.ready?"all required tables/schema present":"missing "+(runtime.missingTables||[]).join(", ")+(runtime.feedbackSkillColumn?"":"; feedback skill column"));
   logAuto("EVIDENCE CYCLE COMPLETE",summary+runtimeSummary+" · specialist checks: "+(result.specialistChecks||[]).filter(x=>x.status==="passed").length+" passed / "+(result.specialistChecks||[]).filter(x=>x.status==="blocked").length+" blocked. No code was generated.");
   if(status)status.textContent=summary+". "+(result.message||"Evidence recorded in D1.");
   const log=$("#autoLog");if(log)renderAuto();
  }catch(error){
   if(status)status.textContent="Evidence cycle could not complete: "+error.message;
   logAuto("EVIDENCE CYCLE FAILED",error.message);
  }finally{evidenceCycleButton.disabled=false;}
 });
}
function clock(){$("#clock").textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())}clock();setInterval(clock,1000);
async function init(){try{const d=await api("/api/health");$("#healthValue").textContent=d.status==="ok"?"ONLINE":"CHECK";$("#providerValue").textContent="DISABLED · NO TOKEN METER";$("#systemStatus").textContent=d.engine==="independent-core"?"CORE ONLINE":"CHECK SYSTEM";$("#statusDot").classList.toggle("online",d.status==="ok");$("#coreMessage").textContent="Independent core · no metered AI usage";$("#researchState").textContent=d.capabilities?.webResearch?"READY":"OFFLINE";for(const id of ["autoStart","runFullSelfImprove","selfImproveCode"]){const button=$("#"+id);if(button){button.disabled=true;button.title="Model-based training and autonomous code generation are unavailable in no-token mode.";}}const autoStatus=$("#autoStatus");if(autoStatus)autoStatus.textContent="No-token mode is active. Deterministic core tools remain available; model-based self-training and autonomous code generation are disabled.";const fullStatus=$("#fullImproveStatus");if(fullStatus)fullStatus.textContent="Unavailable in no-token mode: this workflow requires language-model inference. Your database, memory and GitHub file workspace remain available.";}catch{$("#healthValue").textContent="UNREACHABLE";$("#systemStatus").textContent="OFFLINE"}const connected=await refreshAuth();if(connected)await loadChatHistory()}
init();
