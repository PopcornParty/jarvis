const $ = (s) => document.querySelector(s);
const messages=$("#messages"),promptBox=$("#prompt"),form=$("#chatForm");
let history=[],recognition=null,voiceOutputEnabled=false,currentFileLoaded=false;
function timeLabel(){return new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit"}).format(new Date())}
function addMessage(role,text,label){
 const row=document.createElement("div"),avatar=document.createElement("div"),wrap=document.createElement("div"),sender=document.createElement("span"),bubble=document.createElement("div"),stamp=document.createElement("span");
 row.className="message "+(role==="user"?"user-message":"assistant-message");avatar.className="avatar";avatar.textContent=role==="user"?"Y":"J";wrap.className="bubble-wrap";sender.className="sender";sender.textContent=role==="user"?"YOU":"JARVIS";bubble.className="bubble";bubble.textContent=text;stamp.className="message-time";stamp.textContent=label||timeLabel();wrap.append(sender,bubble,stamp);row.append(avatar,wrap);messages.append(row);messages.scrollTop=messages.scrollHeight;return bubble;
}
function setBusy(v){$("#systemStatus").textContent=v?"PROCESSING":"STANDBY";$("#statusDot").classList.toggle("working",v);$("#coreMessage").textContent=v?"Processing request":"Intelligence system ready";form.querySelector(".send-button").disabled=v}
function speak(text){if(!("speechSynthesis"in window)||!voiceOutputEnabled)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="en-GB";u.rate=1;u.pitch=.92;u.onstart=()=>$("#speakButton").classList.add("active");u.onend=u.onerror=()=>$("#speakButton").classList.remove("active");window.speechSynthesis.speak(u)}
async function sendMessage(text){
 const clean=text.trim();if(!clean)return;addMessage("user",clean);history.push({role:"user",content:clean});promptBox.value="";promptBox.style.height="auto";setBusy(true);const pending=addMessage("assistant","Processing your request…","JARVIS IS THINKING");pending.classList.add("typing");
 try{const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:history.slice(-20)})});const d=await r.json();if(!r.ok)throw Error(d.error||"AI service unavailable");history.push({role:"assistant",content:d.reply});pending.textContent=d.reply;pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent=timeLabel();speak(d.reply)}
 catch(e){pending.textContent=e.message;pending.classList.remove("typing");pending.parentElement.querySelector(".message-time").textContent="CONNECTION STATUS";history.pop()}
 finally{setBusy(false)}
}
form.addEventListener("submit",e=>{e.preventDefault();sendMessage(promptBox.value)});promptBox.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit()}});
promptBox.addEventListener("input",()=>{promptBox.style.height="auto";promptBox.style.height=Math.min(promptBox.scrollHeight,140)+"px"});
$("#clearChat").addEventListener("click",()=>{history=[];if("speechSynthesis"in window)window.speechSynthesis.cancel();messages.replaceChildren();addMessage("assistant","Session cleared. Ready for your next instruction.","SYSTEM")});
$("#settingsButton").addEventListener("click",()=>$("#settingsDialog").showModal());$("#settingsClose").addEventListener("click",()=>$("#settingsDialog").close());
$("#openRepo").addEventListener("click",()=>window.open("https://github.com/PopcornParty/jarvis","_blank","noopener,noreferrer"));
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===b));["assistant","coding","research","memory"].forEach(v=>$("#"+v+"View").classList.toggle("hidden",b.dataset.view!==v));if(b.dataset.view==="memory")loadMemories()}));
$("#voiceButton").addEventListener("click",()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){addMessage("assistant","Voice input isn't supported in this browser. Try a supported browser or continue typing.");return}
 if(recognition){recognition.stop();return}recognition=new SR();recognition.lang="en-GB";recognition.interimResults=true;recognition.continuous=false;$("#voiceButton").classList.add("active");$("#voiceButton").setAttribute("aria-pressed","true");let finalText="";
 recognition.onresult=e=>{let interim="";for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)finalText+=e.results[i][0].transcript;else interim+=e.results[i][0].transcript}promptBox.value=(finalText+interim).trim();promptBox.dispatchEvent(new Event("input"))};
 recognition.onerror=e=>addMessage("assistant",e.error==="not-allowed"?"Microphone permission was blocked. Allow microphone access in browser settings.":"Voice recognition stopped. Try again.");
 recognition.onend=()=>{$("#voiceButton").classList.remove("active");$("#voiceButton").setAttribute("aria-pressed","false");recognition=null;$("#coreMessage").textContent="Intelligence system ready";if(finalText.trim())promptBox.focus()};recognition.start();
});
$("#speakButton").addEventListener("click",()=>{voiceOutputEnabled=!voiceOutputEnabled;const b=$("#speakButton");b.classList.toggle("active",voiceOutputEnabled);b.setAttribute("aria-pressed",String(voiceOutputEnabled));b.querySelector(".button-label").textContent=voiceOutputEnabled?"VOICE ON":"VOICE OFF";if(!voiceOutputEnabled&&"speechSynthesis"in window)window.speechSynthesis.cancel();else speak("Voice responses enabled.")});
$("#stopSpeech").addEventListener("click",()=>{if("speechSynthesis"in window)window.speechSynthesis.cancel();$("#speakButton").classList.remove("active")});
function showResult(el,text){el.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent=text;el.append(p)}
async function api(url,options={}){const r=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Request failed");return d}
async function refreshAuth(){
 try{const d=await api("/api/auth/me");$("#githubState").textContent=d.connected?"CONNECTED": "NOT LINKED";$("#githubMessage").textContent=d.connected?"Connected as "+d.login:"Connect your GitHub account to access repositories.";$("#githubConnect").textContent=d.connected?"GITHUB CONNECTED":"CONNECT GITHUB";if(d.connected)await loadRepos();return d.connected}catch{$("#githubState").textContent="NOT CONFIGURED";return false}
}
$("#githubConnect").addEventListener("click",()=>{window.location.href="/api/auth/github"});
async function loadRepos(){try{const d=await api("/api/github/repos"),sel=$("#repoSelect"),current=sel.value;sel.replaceChildren();for(const r of d.repos){const o=document.createElement("option");o.value=r.full_name;o.textContent=r.full_name+(r.private?" · PRIVATE":"");o.dataset.branch=r.default_branch;sel.append(o)}if(current)sel.value=current;if(!sel.value&&sel.options.length)sel.selectedIndex=0;if(!d.repos.length)showResult($("#changeResult"),"No repositories were returned for this account.")}catch(e){$("#githubMessage").textContent=e.message}}
$("#loadFile").addEventListener("click",async()=>{
 const repo=$("#repoSelect").value,path=$("#filePath").value.trim();if(!repo||!path){$("#fileStatus").textContent="Choose a repository and enter a path";return}
 try{const d=await api("/api/github/file?repo="+encodeURIComponent(repo)+"&path="+encodeURIComponent(path));$("#fileEditor").value=d.content;$("#fileStatus").textContent="Loaded "+d.path;currentFileLoaded=true}catch(e){$("#fileStatus").textContent=e.message;currentFileLoaded=false}
});
$("#proposeChange").addEventListener("click",async()=>{
 const repo=$("#repoSelect").value,path=$("#filePath").value.trim(),content=$("#fileEditor").value;if(!repo||!path||!content){$("#fileStatus").textContent="Repository, path and file content are required";return}
 if(!confirm("Create a draft pull request containing this complete file? Review the diff and checks on GitHub before merging."))return;
 const branch=$("#repoSelect").selectedOptions[0]?.dataset.branch||"main";$("#proposeChange").disabled=true;$("#fileStatus").textContent="Creating branch and draft pull request…";
 try{const d=await api("/api/github/change",{method:"POST",body:JSON.stringify({repo,path,content,base:branch,approved:true})});$("#fileStatus").textContent="Draft pull request created";const a=document.createElement("a");a.href=d.pull_request;a.target="_blank";a.rel="noopener noreferrer";a.textContent="OPEN DRAFT PULL REQUEST #"+d.number;$("#changeResult").replaceChildren(a)}catch(e){$("#fileStatus").textContent=e.message}finally{$("#proposeChange").disabled=false}
});
$("#researchForm").addEventListener("submit",async e=>{
 e.preventDefault();const q=$("#researchQuery").value.trim(),out=$("#researchResults");if(!q)return;showResult(out,"Searching public web results…");
 try{const d=await api("/api/research?q="+encodeURIComponent(q));out.replaceChildren();if(!d.results.length){showResult(out,"No results found. Try a different search phrase.");return}
 for(const item of d.results){const card=document.createElement("article");card.className="result-card";const a=document.createElement("a");a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=item.title||item.url;const p=document.createElement("p");p.textContent=item.snippet||"Open the source to inspect its contents.";const url=document.createElement("small");url.textContent=item.url;card.append(a,p,url);out.append(card)}
 }catch(err){showResult(out,err.message)}
});
async function loadMemories(){const list=$("#memoryList");showResult(list,"Loading saved memories…");try{const d=await api("/api/memory");list.replaceChildren();if(!d.items.length){showResult(list,"No saved memories yet.");return}for(const item of d.items){const card=document.createElement("article");card.className="result-card";const p=document.createElement("p");p.textContent=item.content;const b=document.createElement("button");b.className="control-button";b.textContent="DELETE";b.addEventListener("click",async()=>{try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({id:item.id})});loadMemories()}catch(e){p.textContent=e.message}});card.append(p,b);list.append(card)}}catch(e){showResult(list,e.message)}}
$("#saveMemory").addEventListener("click",async()=>{const input=$("#memoryInput"),content=input.value.trim();if(!content)return;try{await api("/api/memory",{method:"POST",body:JSON.stringify({content})});input.value="";await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});
$("#deleteAllMemories").addEventListener("click",async()=>{if(!confirm("Delete every saved JARVIS memory for this account?"))return;try{await api("/api/memory",{method:"DELETE",body:JSON.stringify({all:true})});await loadMemories()}catch(e){showResult($("#memoryList"),e.message)}});
function clock(){$("#clock").textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())}clock();setInterval(clock,1000);
async function init(){try{const d=await api("/api/health");$("#healthValue").textContent=d.status==="ok"?"ONLINE":"CHECK";$("#providerValue").textContent=d.aiConfigured?"CONNECTED":"NOT CONFIGURED";$("#systemStatus").textContent=d.aiConfigured?"AI READY":"CORE OFFLINE";$("#statusDot").classList.toggle("online",Boolean(d.aiConfigured));$("#coreMessage").textContent=d.aiConfigured?"Intelligence system ready":"Awaiting AI connection";$("#researchState").textContent=d.capabilities?.webResearch?"READY":"OFFLINE";$("#githubState").textContent=d.capabilities?.codingAgent?"SETUP REQUIRED":"NOT LINKED"}catch{$("#healthValue").textContent="UNREACHABLE";$("#systemStatus").textContent="OFFLINE"}await refreshAuth()}
init();
