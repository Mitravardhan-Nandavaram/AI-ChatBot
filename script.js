const stage = document.getElementById("stage");
const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const apiKeyInput = document.getElementById("apiKeyInput");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const keyBar = document.getElementById("keyBar");
const statusText = document.getElementById("statusText");
const statusDot = document.getElementById("statusDot");
const clearBtn = document.getElementById("clearBtn");
const chipsEl = document.getElementById("chips");

let history = JSON.parse(localStorage.getItem("botbuddy_history") || "[]");

function setRobot(state, text) {
  stage.classList.remove("thinking", "speaking");
  if (state) stage.classList.add(state);
  if (text) statusText.textContent = text;
}

function refreshKey() {
  const has = Boolean(localStorage.getItem("geminiApiKey"));
  keyBar.classList.toggle("hidden", has);
  statusDot.classList.toggle("on", has);
  statusText.textContent = has ? "Online - ready" : "Offline - add API key";
}
apiKeyInput.value = localStorage.getItem("geminiApiKey") || "";
saveKeyBtn.addEventListener("click", () => {
  localStorage.setItem("geminiApiKey", apiKeyInput.value.trim());
  refreshKey();
});
refreshKey();

function escapeHtml(t) { const d = document.createElement("div"); d.textContent = t; return d.innerHTML; }

function addBubble(role, text) {
  const row = document.createElement("div");
  row.className = "row " + (role === "user" ? "user" : "bot");
  const b = document.createElement("div");
  b.className = "bubble " + (role === "user" ? "user-b" : "bot-b");
  b.innerHTML = escapeHtml(text).replace(/```[\w]*\n([\s\S]*?)```/g, "<pre>$1</pre>");
  row.appendChild(b);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function render() {
  messagesEl.innerHTML = "";
  if (!history.length) {
    messagesEl.innerHTML = '<div class="welcome"><h1>What\'s on your mind today?</h1><p>Ask BotBuddy anything - or tap a suggestion below.</p></div>';
    return;
  }
  history.forEach(m => addBubble(m.role, m.content));
}
clearBtn.addEventListener("click", () => {
  history = [];
  localStorage.removeItem("botbuddy_history");
  render();
});

chipsEl.addEventListener("click", e => {
  if (!e.target.classList.contains("chip")) return;
  const map = {
    "Explain a topic simply": "Explain this topic in simple words: ",
    "Write an email": "Write a professional email about: ",
    "Help with code": "Help me with this code problem: ",
    "Make a study plan": "Make a study plan for: "
  };
  input.value = map[e.target.textContent] || "";
  input.focus();
});

async function askGemini() {
  const apiKey = localStorage.getItem("geminiApiKey");
  if (!apiKey) throw new Error("Add your Gemini API key in the yellow bar first.");
  const contents = history.map(m => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }]
  }));
  const saved = localStorage.getItem("geminiModel");
  const models = [saved, "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-2.5-flash"]
    .filter((m, i, l) => m && l.indexOf(m) === i);
  let lastError = null;
  for (const model of models) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents })
    });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem("geminiModel", model);
      return data.candidates[0].content.parts.map(p => p.text).join("");
    }
    lastError = new Error(data.error?.message || "Request failed");
    if (![404, 429, 503].includes(res.status)) throw lastError;
    if (model === saved) localStorage.removeItem("geminiModel");
  }
  throw new Error("All models are busy right now (Google high demand). Wait 1-2 minutes and send again.");
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  if (messagesEl.querySelector(".welcome")) messagesEl.innerHTML = "";
  history.push({ role: "user", content: text });
  addBubble("user", text);
  input.value = ""; input.style.height = "auto";

  setRobot("thinking", "Thinking...");
  const row = document.createElement("div");
  row.className = "row bot";
  row.innerHTML = '<div class="bubble bot-b typing"><span></span><span></span><span></span></div>';
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  sendBtn.disabled = true;
  try {
    const reply = await askGemini();
    history.push({ role: "assistant", content: reply });
    row.remove();
    addBubble("assistant", reply);
    setRobot("speaking", "Replying...");
    setTimeout(() => setRobot(null, "Online - ready"), 2200);
  } catch (err) {
    row.remove();
    addBubble("assistant", "Error: " + err.message);
    history = history.slice(0, -1);
    setRobot(null, localStorage.getItem("geminiApiKey") ? "Online - ready" : "Offline - add API key");
  }
  localStorage.setItem("botbuddy_history", JSON.stringify(history));
  sendBtn.disabled = false;
  input.focus();
});

input.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
});
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 120) + "px";
});


// ===== Options from the screenshot: rail, +, Think, mic =====
const railToggle = document.getElementById("railToggle");
const railNew = document.getElementById("railNew");
const railSearch = document.getElementById("railSearch");
const railKey = document.getElementById("railKey");
const attachBtn = document.getElementById("attachBtn");
const fileInput = document.getElementById("fileInput");
const fileChip = document.getElementById("fileChip");
const thinkBtn = document.getElementById("thinkBtn");
const micBtn = document.getElementById("micBtn");

let thinkMode = false;
let attachedText = "";

railToggle.addEventListener("click", () => {
  stage.style.display = stage.style.display === "none" ? "" : "none";
});
railNew.addEventListener("click", () => clearBtn.click());
railSearch.addEventListener("click", () => {
  const q = prompt("Search in this chat:");
  if (!q) return;
  const hit = history.find(m => m.content.toLowerCase().includes(q.toLowerCase()));
  alert(hit ? "Found: " + hit.content.slice(0, 160) : "No message matches \"" + q + "\"");
});
railKey.addEventListener("click", () => {
  keyBar.classList.remove("hidden");
  apiKeyInput.focus();
});

thinkBtn.addEventListener("click", () => {
  thinkMode = !thinkMode;
  thinkBtn.classList.toggle("active", thinkMode);
});

attachBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;
  attachedText = (await file.text()).slice(0, 6000);
  fileChip.textContent = "Attached: " + file.name + " (it will be sent with your next message)";
  fileChip.classList.add("show");
});

micBtn.addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("Voice input needs Chrome."); return; }
  const rec = new SR();
  rec.lang = "en-IN";
  micBtn.classList.add("recording");
  rec.onresult = e => { input.value = e.results[0][0].transcript; input.focus(); };
  rec.onend = () => micBtn.classList.remove("recording");
  rec.start();
});

// Think mode and attachments change what is actually sent to Gemini
const _realAsk = askGemini;
askGemini = async function () {
  if (attachedText) {
    history[history.length - 1].content += "\n\nAttached file content:\n" + attachedText;
    attachedText = "";
    fileChip.classList.remove("show");
    fileInput.value = "";
  }
  if (thinkMode) {
    history[history.length - 1].content = "Think step by step, show your reasoning briefly, then give the final answer.\n\n" + history[history.length - 1].content;
  }
  return _realAsk();
};

render();