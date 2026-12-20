const $ = (selector) => document.querySelector(selector);
const messages = $("#messages");
const promptBox = $("#prompt");
const form = $("#chatForm");
let history = [];

function timeLabel() {
  return new Intl.DateTimeFormat(undefined, {hour:"2-digit",minute:"2-digit"}).format(new Date());
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function addMessage(role, text, label) {
  const row = document.createElement("div");
  row.className = "message " + (role === "user" ? "user-message" : "assistant-message");
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "Y" : "J";
  const wrap = document.createElement("div");
  wrap.className = "bubble-wrap";
  const sender = document.createElement("span");
  sender.className = "sender";
  sender.textContent = role === "user" ? "YOU" : "JARVIS";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  const stamp = document.createElement("span");
  stamp.className = "message-time";
  stamp.textContent = label || timeLabel();
  wrap.append(sender, bubble, stamp);
  row.append(avatar, wrap);
  messages.append(row);
  messages.scrollTop = messages.scrollHeight;
}
function setBusy(busy) {
  $("#systemStatus").textContent = busy ? "PROCESSING" : "STANDBY";
  $("#statusDot").style.background = busy ? "#65caff" : "#e6a64c";
  $("#statusDot").style.boxShadow = busy ? "0 0 10px #65caff" : "0 0 10px #e6a64c";
  $("#coreMessage").textContent = busy ? "Processing request" : "Awaiting AI provider";
}
async function sendMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  addMessage("user", clean);
  history.push({role:"user",content:clean});
  promptBox.value = "";
  promptBox.style.height = "auto";
  setBusy(true);
  try {
    const response = await fetch("/api/chat", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:history.slice(-20)})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The AI service is not available yet.");
    const answer = data.reply || "I didn't receive a response.";
    history.push({role:"assistant",content:answer});
    addMessage("assistant", answer);
  } catch (error) {
    const explanation = error.message.includes("not configured")
      ? "My interface and backend are working, but my AI provider has not been connected yet. Configure a supported provider securely in Vercel to activate live reasoning. No fake response has been generated."
      : error.message;
    addMessage("assistant", explanation, "CONNECTION STATUS");
    history.pop();
  } finally {
    setBusy(false);
  }
}
form.addEventListener("submit", event => { event.preventDefault(); sendMessage(promptBox.value); });
promptBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
});
promptBox.addEventListener("input", () => { promptBox.style.height="auto"; promptBox.style.height=Math.min(promptBox.scrollHeight,120)+"px"; });
$("#clearChat").addEventListener("click", () => {
  history = [];
  messages.replaceChildren();
  addMessage("assistant","Session cleared. Ready for your next instruction.","SYSTEM");
});
$("#settingsButton").addEventListener("click", () => $("#settingsDialog").showModal());
document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
  ["assistant","coding","memory"].forEach(view => $("#"+view+"View").classList.toggle("hidden", button.dataset.view !== view));
}));
$("#voiceButton").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { addMessage("assistant","Voice input is not supported by this browser. Text chat remains available."); return; }
  const recognition = new SpeechRecognition();
  recognition.lang = navigator.language || "en-GB";
  recognition.interimResults = false;
  recognition.onresult = event => { promptBox.value = event.results[0][0].transcript; promptBox.focus(); };
  recognition.onerror = () => addMessage("assistant","Voice recognition could not start. Check microphone permission.");
  recognition.start();
});
function updateClock() { $("#clock").textContent = new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date()); }
updateClock(); setInterval(updateClock,1000);
fetch("/api/health").then(r=>r.json()).then(data=>{
  $("#healthValue").textContent = data.status === "ok" ? "ONLINE" : "CHECK";
  $("#providerValue").textContent = data.aiConfigured ? "CONNECTED" : "NOT CONFIGURED";
  $("#systemStatus").textContent = data.aiConfigured ? "AI READY" : "CORE ONLINE";
  $("#statusDot").style.background = data.aiConfigured ? "#55e3a5" : "#e6a64c";
  $("#statusDot").style.boxShadow = data.aiConfigured ? "0 0 10px #55e3a5" : "0 0 10px #e6a64c";
  $("#coreMessage").textContent = data.aiConfigured ? "AI provider connected" : "Awaiting AI provider";
}).catch(()=>{
  $("#healthValue").textContent = "UNREACHABLE";
  $("#systemStatus").textContent = "OFFLINE";
});
