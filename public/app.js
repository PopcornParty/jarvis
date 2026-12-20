const $ = (selector) => document.querySelector(selector);
const messages = $("#messages");
const promptBox = $("#prompt");
const form = $("#chatForm");
let history = [];
let recognition = null;
let voiceOutputEnabled = false;
let speaking = false;

function timeLabel() {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date());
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
  return bubble;
}
function setBusy(busy) {
  $("#systemStatus").textContent = busy ? "PROCESSING" : "STANDBY";
  $("#statusDot").classList.toggle("working", busy);
  $("#coreMessage").textContent = busy ? "Processing request" : "Intelligence system ready";
  form.querySelector(".send-button").disabled = busy;
}
function speak(text) {
  if (!("speechSynthesis" in window) || !voiceOutputEnabled) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB";
  utterance.rate = 1;
  utterance.pitch = 0.92;
  utterance.onstart = () => { speaking = true; $("#speakButton").classList.add("active"); };
  utterance.onend = utterance.onerror = () => { speaking = false; $("#speakButton").classList.remove("active"); };
  window.speechSynthesis.speak(utterance);
}
async function sendMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  addMessage("user", clean);
  history.push({ role: "user", content: clean });
  promptBox.value = "";
  promptBox.style.height = "auto";
  setBusy(true);
  const pending = addMessage("assistant", "Processing your request…", "JARVIS IS THINKING");
  pending.classList.add("typing");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-20) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The AI service is unavailable.");
    const answer = data.reply || "I didn't receive a response.";
    history.push({ role: "assistant", content: answer });
    pending.textContent = answer;
    pending.classList.remove("typing");
    pending.parentElement.querySelector(".message-time").textContent = timeLabel();
    if (voiceOutputEnabled) speak(answer);
  } catch (error) {
    pending.textContent = error.message;
    pending.classList.remove("typing");
    pending.parentElement.querySelector(".message-time").textContent = "CONNECTION STATUS";
    history.pop();
  } finally {
    setBusy(false);
    promptBox.focus();
  }
}
form.addEventListener("submit", event => { event.preventDefault(); sendMessage(promptBox.value); });
promptBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
});
promptBox.addEventListener("input", () => {
  promptBox.style.height = "auto";
  promptBox.style.height = Math.min(promptBox.scrollHeight, 140) + "px";
});
$("#clearChat").addEventListener("click", () => {
  history = [];
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  messages.replaceChildren();
  addMessage("assistant", "Session cleared. Ready for your next instruction.", "SYSTEM");
});
$("#settingsButton").addEventListener("click", () => $("#settingsDialog").showModal());
$("#openRepo").addEventListener("click", () => window.open("https://github.com/PopcornParty/jarvis", "_blank", "noopener,noreferrer"));
document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
  ["assistant", "coding", "memory"].forEach(view => $("#" + view + "View").classList.toggle("hidden", button.dataset.view !== view));
}));
$("#voiceButton").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    addMessage("assistant", "Voice input isn't supported in this browser. Try Chrome or Edge, or continue typing.");
    return;
  }
  if (recognition) { recognition.stop(); return; }
  recognition = new SpeechRecognition();
  recognition.lang = "en-GB";
  recognition.interimResults = true;
  recognition.continuous = false;
  $("#voiceButton").classList.add("active");
  $("#voiceButton").setAttribute("aria-pressed", "true");
  $("#coreMessage").textContent = "Listening for your instruction";
  let finalText = "";
  recognition.onresult = event => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
      else interim += event.results[i][0].transcript;
    }
    promptBox.value = (finalText + interim).trim();
    promptBox.dispatchEvent(new Event("input"));
  };
  recognition.onerror = event => addMessage("assistant", event.error === "not-allowed" ? "Microphone permission was blocked. Allow microphone access in your browser settings." : "Voice recognition stopped. You can try again.");
  recognition.onend = () => {
    $("#voiceButton").classList.remove("active");
    $("#voiceButton").setAttribute("aria-pressed", "false");
    recognition = null;
    $("#coreMessage").textContent = "Intelligence system ready";
    if (finalText.trim()) promptBox.focus();
  };
  recognition.start();
});
$("#speakButton").addEventListener("click", () => {
  voiceOutputEnabled = !voiceOutputEnabled;
  const button = $("#speakButton");
  button.classList.toggle("active", voiceOutputEnabled);
  button.setAttribute("aria-pressed", String(voiceOutputEnabled));
  button.querySelector(".button-label").textContent = voiceOutputEnabled ? "VOICE ON" : "VOICE OFF";
  if (!voiceOutputEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
  if (voiceOutputEnabled) speak("Voice responses enabled.");
});
$("#stopSpeech").addEventListener("click", () => {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  speaking = false;
  $("#speakButton").classList.remove("speaking");
});
$("#settingsClose").addEventListener("click", () => $("#settingsDialog").close());
function updateClock() {
  $("#clock").textContent = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date());
}
updateClock();
setInterval(updateClock, 1000);
fetch("/api/health").then(r => r.json()).then(data => {
  $("#healthValue").textContent = data.status === "ok" ? "ONLINE" : "CHECK";
  $("#providerValue").textContent = data.aiConfigured ? "CONNECTED" : "NOT CONFIGURED";
  $("#systemStatus").textContent = data.aiConfigured ? "AI READY" : "CORE OFFLINE";
  $("#statusDot").classList.toggle("online", Boolean(data.aiConfigured));
  $("#coreMessage").textContent = data.aiConfigured ? "Intelligence system ready" : "Awaiting AI connection";
  $("#githubState").textContent = data.capabilities?.codingAgent ? "CONNECTED" : "NOT LINKED";
  $("#researchState").textContent = data.capabilities?.webResearch ? "READY" : "PLANNED";
}).catch(() => {
  $("#healthValue").textContent = "UNREACHABLE";
  $("#systemStatus").textContent = "OFFLINE";
});
