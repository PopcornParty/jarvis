const $=s=>document.querySelector(s);
const messages=$("#messages"),promptBox=$("#prompt"),form=$("#chatForm");
let history=[],activeRequest=null,thinkingTimer=null,chatPreferences=[],lastAssistantReply="",recognition=null,voiceOutputEnabled=false,callActive=false,micMuted=false,assistantSpeaking=false,restartTimer=null,voiceSendTimer=null,voiceQueue=Promise.resolve();
function timeLabel(){return new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit"}).format(new Date())}
function addMessage(role,text,label){const row=document.createElement("div"),avatar=document.createElement("div"),wrap=document.createElement("div"),sender=document.createElement("span"),bubble=document.createElement("div"),stamp=document.createElement("span");row.className="message "+(role==="user"?"user-message":"assistant-message");avatar.className="avatar";avatar.textContent=role==="user"?"Y":"J";wrap.className="bubble-wrap";sender.className="sender";sender.textContent=role==="user"?"YOU":"JARVIS";bubble.className="bubble";bubble.textContent=text;stamp.className="message-time";stamp.textContent=label||timeLabel();wrap.append(sender,bubble,stamp);row.append(avatar,wrap);messages.append(row);messages.scrollTop=messages.scrollHeight;return bubble}
function setBusy(v){$("#systemStatus").textContent=v?"PROCESSING":"STANDBY";$("#statusDot").classList.toggle("working",v);$("#coreMessage").textContent=v?"Processing request":"Intelligence system ready";form.querySelector(".send-button").disabled=v}
function setCallState(state,detail){$("#voiceTitle").textContent=state;$("#voiceSubtitle").textContent=detail;$("#voiceVisual").classList.toggle("listening",state==="Listening…");$("#voiceVisual").classList.toggle("speaking",state==="JARVIS is speaking",);$("#voiceVisual").classList.toggle("thinking",state==="Thinking…")}
function updateTranscript(who,text){const el=$("#voiceTranscript");if(el.textContent==="Your conversation transcript will appear here.")el.textContent="";const line=document.createElement("p");line.className="transcript-line";const b=document.createElement("b");b.textContent=who+": ";line.append(b,document.createTextNode(text));el.append(line);el.scrollTop=el.scrollHeight}
let voiceGeneration=0,activeAudio=null,activeAudioSource=null,voiceAudioContext=null,activeTtsController=null,voiceFinalText="",voiceInterimText="",voiceSilenceTimer=null,recognitionWanted=false;
function splitSpeechText(text){
 const clean=String(text).replace(/\s+/g," ").trim(),parts=[];
 let rest=clean;
 while(rest.length>460){
  let cut=Math.max(rest.lastIndexOf(". ",460),rest.lastIndexOf("? ",460),rest.lastIndexOf("! ",460),rest.lastIndexOf(", ",460),rest.lastIndexOf(" ",460));
  if(cut<180)cut=460;
  parts.push(rest.slice(0,cut+1).trim());rest=rest.slice(cut+1).trim();
 }
 if(rest)parts.push(rest);
 return parts;
}
function speakWithBrowserVoice(text){
 return new Promise((resolve,reject)=>{
  if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){reject(Error("This browser has no built-in speech voice."));return}
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  const voices=window.speechSynthesis.getVoices();
  const voice=voices.find(v=>v.lang==="en-GB")||voices.find(v=>v.lang?.startsWith("en"));
  if(voice)utterance.voice=voice;
  utterance.lang="en-GB";utterance.rate=1;utterance.pitch=1;
  utterance.onend=()=>resolve();
  utterance.onerror=()=>reject(Error("The device could not play its built-in voice."));
  window.speechSynthesis.speak(utterance);
 });
}
async function speak(text,{resumeListening=true}={}){
 if(!callActive)return;
 const id=++voiceGeneration;
 activeTtsController?.abort();activeTtsController=new AbortController();
 if(activeAudio){activeAudio.pause();activeAudio.src="";activeAudio=null}
 assistantSpeaking=true;setCallState("JARVIS is speaking","You can speak to interrupt.");
 const chunks=splitSpeechText(text);
 try{
  for(const chunk of chunks){
   if(id!==voiceGeneration||!callActive)return;
   const response=await fetch("/api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:chunk}),signal:activeTtsController.signal});
   if(!response.ok)throw Error(response.status===429?"Free voice limit reached for now.": "Natural voice service is temporarily unavailable.");
   const blob=await response.blob();
   if(id!==voiceGeneration||!callActive)return;
   const audioContext=voiceAudioContext||(window.AudioContext?new AudioContext():window.webkitAudioContext?new webkitAudioContext():null);
   if(!audioContext)throw Error("This browser cannot play generated voice audio.");
   voiceAudioContext=audioContext;
   if(audioContext.state==="suspended")await audioContext.resume();
   const decoded=await audioContext.decodeAudioData(await blob.arrayBuffer());
   if(id!==voiceGeneration||!callActive)return;
   await new Promise(resolve=>{
    const source=audioContext.createBufferSource();activeAudioSource=source;source.buffer=decoded;source.connect(audioContext.destination);
    source.onended=()=>{if(activeAudioSource===source)activeAudioSource=null;resolve()};
    source.start();
   });
  }
  if(id===voiceGeneration&&callActive){
   assistantSpeaking=false;
   if(resumeListening){setCallState(micMuted?"Microphone muted":"Listening…",micMuted?"Unmute when you're ready to speak.":"I'm listening.");startRecognition()}
  }
 }catch(error){
  if(error.name==="AbortError"||id!==voiceGeneration)return;
  if(callActive){
   try{
    setCallState("JARVIS is speaking","Using your device's built-in voice.");
    await speakWithBrowserVoice(text);
    if(id!==voiceGeneration||!callActive)return;
    assistantSpeaking=false;
    if(resumeListening){setCallState(micMuted?"Microphone muted":"Listening…",micMuted?"Unmute when you're ready to speak.":"I'm listening.");startRecognition()}
   }catch{
    assistantSpeaking=false;
    if(callActive)setCallState("Voice unavailable","Your device couldn't play audio. Check its sound and voice settings.");
   }
  }
 }
}
function stopVoiceOutput(){
 voiceGeneration++;
 activeTtsController?.abort();activeTtsController=null;
 if(activeAudio){activeAudio.pause();activeAudio.src="";activeAudio=null}
 if(activeAudioSource){try{activeAudioSource.stop()}catch{}activeAudioSource=null}
 assistantSpeaking=false;
}
async function sendMessage(text,{fromCall=false}={}){
 const clean=text.trim();if(!clean)return;
 const correction=/\b(?:you )?(?:don'?t|do not) need to say that\b|\bstop narrating\b|\bskip the play[- ]by[- ]play\b/i.test(clean);
 if(correction){const preference="Do not narrate routine actions or announce obvious progress. Work quietly, then give a concise result when there is something useful to report.";if(!chatPreferences.includes(preference))chatPreferences.push(preference);const note="Got it. I’ll skip routine play-by-play for the rest of this chat and focus on the result.";addMessage("user",clean);addMessage("assistant",note);history.push({role:"user",content:clean},{role:"assistant",content:note});lastAssistantReply=note;if(fromCall){updateTranscript("YOU",clean);updateTranscript("JARVIS",note);speak(note)}return;}
 if(fromCall){updateTranscript("YOU",clean)}
 addMessage("user",clean);history.push({role:"user",content:clean});promptBox.value="";promptBox.style.height="auto";setBusy(true);if(callActive){setCallState("Thinking…","One moment.");stopVoiceOutput()}const pending=addMessage("assistant","Understanding your request…","JARVIS IS THINKING");pending.classList.add("typing");const thinkingMessages=["Working through the details…","Planning the response…","Putting the answer together…"];let thinkingIndex=0;clearInterval(thinkingTimer);thinkingTimer=setInterval(()=>{if(pending.classList.contains("typing"))pending.textContent=thinkingMessages[thinkingIndex++%thinkingMessages.length]},1800);
 try{activeRequest=new AbortController();const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:history.slice(-8),chatPreferences}),signal:activeRequest.signal});if(!r.ok){const d=await r.json().catch(()=>({}));throw Error(d.error||"AI service unavailable")}
 let reply="";
 if(r.headers.get("content-type")?.includes("text/event-stream")&&r.body){
  const reader=r.body.getReader(),decoder=new TextDecoder();let buffer="";
  while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const parts=buffer.split(/\r?\n/);buffer=parts.pop()||"";for(const line of parts){if(!line.startsWith("data:"))continue;const raw=line.slice(5).trim();if(!raw||raw==="[DONE]")continue;try{const item=JSON.parse(raw);const token=item.response??item.choices?.[0]?.delta?.content??"";if(token){reply+=token;clearInterval(thinkingTimer);pending.textContent=reply;pending.classList.remove("typing");messages.scrollTop=messages.scrollHeight}}catch{}}}
 }else{const d=await r.json();reply=d.reply||""}clearInterval(thinkingTimer);
 if(!reply.trim())throw Error("The AI model returned an empty response.");history.push({role:"assistant",content:reply});lastAssistantReply=reply;pending.textContent=reply;pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent=timeLabel();if(callActive){updateTranscript("JARVIS",reply);stopVoiceOutput();speak(reply)}}
 catch(e){clearInterval(thinkingTimer);pending.textContent=e.message;pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent="CONNECTION STATUS";history.pop();if(callActive){updateTranscript("JARVIS",e.message);setCallState("Connection issue","Try speaking again in a moment.");startRecognition()}}
 finally{clearInterval(thinkingTimer);thinkingTimer=null;activeRequest=null;setBusy(false)}
}
form.addEventListener("submit",e=>{e.preventDefault();sendMessage(promptBox.value)});promptBox.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit()}});promptBox.addEventListener("input",()=>{promptBox.style.height="auto";promptBox.style.height=Math.min(promptBox.scrollHeight,140)+"px"});
$("#clearChat").addEventListener("click",()=>{activeRequest?.abort();activeRequest=null;clearInterval(thinkingTimer);thinkingTimer=null;setBusy(false);history=[];chatPreferences=[];lastAssistantReply="";stopVoiceOutput();messages.replaceChildren();addMessage("assistant","Session cleared. Ready for your next instruction.","SYSTEM")});
$("#settingsButton").addEventListener("click",()=>$("#settingsDialog").showModal());$("#githubConnectSettings").addEventListener("click",()=>{window.location.href="/api/auth/github"});$("#settingsClose").addEventListener("click",()=>$("#settingsDialog").close());
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===b));["assistant","research","memory"].forEach(v=>$("#"+v+"View").classList.toggle("hidden",b.dataset.view!==v));if(b.dataset.view==="memory")loadMemories()}));
function stopRecognition(){
 recognitionWanted=false;
 if(recognition){const old=recognition;recognition=null;try{old.onend=null;old.stop()}catch{}}
}
function startRecognition(){
 if(!callActive||micMuted||recognition)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){setCallState("Voice unavailable","This browser doesn't support speech recognition. Use the text box instead.");return}
 recognitionWanted=true;
 const rec=new SR();recognition=rec;rec.lang="en-GB";rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
 rec.onstart=()=>{if(callActive&&!assistantSpeaking)setCallState("Listening…","Speak naturally. You can interrupt JARVIS at any time.")};
 rec.onresult=e=>{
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
   if(assistantSpeaking&&interim.trim()){stopVoiceOutput();setCallState("Listening…","Go ahead — I'm listening.")}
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
  if(callActive&&!micMuted&&recognitionWanted){clearTimeout(restartTimer);restartTimer=setTimeout(()=>{if(callActive&&!micMuted&&!recognition)startRecognition()},300)}
 };
 try{rec.start()}catch{if(recognition===rec)recognition=null;clearTimeout(restartTimer);restartTimer=setTimeout(startRecognition,500)}
}
function endCall(){callActive=false;stopRecognition();clearTimeout(restartTimer);clearTimeout(voiceSilenceTimer);voiceFinalText="";voiceInterimText="";voiceQueue=Promise.resolve();stopVoiceOutput();$("#voiceDialog").close();$("#voiceButton").classList.remove("active");$("#voiceButton").setAttribute("aria-pressed","false")}
$("#voiceButton").addEventListener("click",()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){addMessage("assistant","Voice calling isn't supported in this browser. Try a browser with speech recognition, or use text chat.");return}callActive=true;micMuted=false;voiceFinalText="";voiceInterimText="";const AC=window.AudioContext||window.webkitAudioContext;if(AC){try{voiceAudioContext=voiceAudioContext||new AC();voiceAudioContext.resume().catch(()=>{})}catch{}}$("#voiceTranscript").replaceChildren();$("#voiceButton").classList.add("active");$("#voiceButton").setAttribute("aria-pressed","true");$("#voiceDialog").showModal();setCallState("Connecting…","Starting the microphone. Wait for Listening… before speaking.");startRecognition()});
$("#voiceClose").addEventListener("click",endCall);$("#voiceHangup").addEventListener("click",endCall);
$("#speakButton").addEventListener("click",()=>{voiceOutputEnabled=!voiceOutputEnabled;$("#speakButton").classList.toggle("active",voiceOutputEnabled);$("#speakButton").setAttribute("aria-pressed",String(voiceOutputEnabled));$("#speakButton .button-label").textContent=voiceOutputEnabled?"VOICE ON":"VOICE OFF";if(!voiceOutputEnabled){stopVoiceOutput()}});
$("#stopSpeech").addEventListener("click",()=>{stopVoiceOutput();if(callActive)setCallState("Listening…","I'm listening.")});
$("#voiceMute").addEventListener("click",()=>{micMuted=!micMuted;$("#voiceMute").textContent=micMuted?"UNMUTE MIC":"MUTE MIC";if(micMuted){stopRecognition();setCallState("Microphone muted","Unmute when you're ready to speak.")}else{recognitionWanted=true;startRecognition()}});
function showResult(el,text){el.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent=text;el.append(p)}
async function api(url,options={}){const r=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Request failed");return d}
async function refreshAuth(){try{const d=await api("/api/auth/me");$("#githubState").textContent=d.connected?"CONNECTED":"NOT LINKED";return d.connected}catch{$("#githubState").textContent="NOT CONFIGURED";return false}}
$("#researchForm").addEventListener("submit",async e=>{e.preventDefault();const q=$("#researchQuery").value.trim(),out=$("#researchResults");if(!q)return;showResult(out,"Searching public web results…");try{const d=await api("/api/research?q="+encodeURIComponent(q));out.replaceChildren();if(!d.results.length){showResult(out,"No results found. Try a different search phrase.");return}for(const item of d.results){const card=document.createElement("article");card.className="result-card";const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=item.title||item.url;const p=document.createElement("p");p.textContent=item.snippet||"Open the source to inspect its contents.";const url=document.createElement("small");url.textContent=item.url;card.append(a,p,url);out.append(card)}}catch(err){showResult(out,err.message)}});
async function loadMemories(){const list=$("#memoryList");showResult(list,"Loading saved memories…");try{const d=await api("/api/memory");list.replaceChildren();if(!d.items.length){showResult(list,"No saved memories yet.");return}for(const item of d.items){const card=document.createElement("article");card.className="result-card";const p=document.createElement("p");p.textContent=item.content;const b=document.createElement("button");b.className="control-button";b.textContent="DELETE";b.addEventListener("click",async()=>{try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({id:item.id})});loadMemories()}catch(e){p.textContent=e.message}});card.append(p,b);list.append(card)}}catch(e){showResult(list,e.message)}}
$("#saveMemory").addEventListener("click",async()=>{const input=$("#memoryInput"),content=input.value.trim();if(!content)return;try{await api("/api/memory",{method:"POST",body:JSON.stringify({content})});input.value="";await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});
$("#deleteAllMemories").addEventListener("click",async()=>{if(!confirm("Delete every saved JARVIS memory for this account?"))return;try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({all:true})});await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});
function clock(){$("#clock").textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())}clock();setInterval(clock,1000);
async function init(){try{const d=await api("/api/health");$("#healthValue").textContent=d.status==="ok"?"ONLINE":"CHECK";$("#providerValue").textContent=d.aiConfigured?"CONNECTED":"NOT CONFIGURED";$("#systemStatus").textContent=d.aiConfigured?"AI READY":"CORE OFFLINE";$("#statusDot").classList.toggle("online",Boolean(d.aiConfigured));$("#coreMessage").textContent=d.aiConfigured?"Intelligence system ready":"Awaiting AI connection";$("#researchState").textContent=d.capabilities?.webResearch?"READY":"OFFLINE"}catch{$("#healthValue").textContent="UNREACHABLE";$("#systemStatus").textContent="OFFLINE"}await refreshAuth()}
init();
