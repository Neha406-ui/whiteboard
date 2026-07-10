/* ---------------- Setup ---------------- */
const socket = io();

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const cursorLayer = document.getElementById("cursor-layer");
const statusEl = document.getElementById("status");

let drawing = false;
let lastPoint = null;
let currentStrokeId = null;
let currentRoom = null;

let color = "#000000";
let brushSize = 5;
let eraser = false;
let touchMode = false;

const BG = "#ffffff";

/* ---------------- Canvas sizing ---------------- */
function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redrawAll();
}
window.addEventListener("resize", resizeCanvas);

/* ---------------- Drawing helpers ---------------- */
function drawSegment(from, to, strokeColor, width) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function redrawAll() {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // strokes is populated only on "state" events; live drawing uses segment stream
  if (window.__strokes) {
    for (const stroke of window.__strokes) {
      const c = stroke.tool === "eraser" ? BG : stroke.color;
      for (let i = 1; i < stroke.points.length; i++) {
        drawSegment(stroke.points[i - 1], stroke.points[i], c, stroke.width);
      }
    }
  }
}

/* ---------------- Coordinate mapping ---------------- */
function getPos(evt) {
  const rect = canvas.getBoundingClientRect();
  let clientX, clientY;
  if (evt.touches && evt.touches.length) {
    clientX = evt.touches[0].clientX;
    clientY = evt.touches[0].clientY;
  } else {
    clientX = evt.clientX;
    clientY = evt.clientY;
  }
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

/* ---------------- Pointer events ---------------- */
function startDraw(evt) {
  if (!currentRoom) return;
  evt.preventDefault();
  drawing = true;
  lastPoint = getPos(evt);
  currentStrokeId = Date.now() + "-" + Math.random().toString(36).slice(2);
}

function moveDraw(evt) {
  if (!currentRoom) return;
  const pos = getPos(evt);
  // send cursor live
  sendCursor(pos);
  if (!drawing) return;
  evt.preventDefault();
  const point = { x: pos.x, y: pos.y };
  const strokeColor = eraser ? BG : color;
  const strokeWidth = eraser ? brushSize * 2 : brushSize;

  // draw locally
  drawSegment(lastPoint, point, strokeColor, strokeWidth);

  // send to server
  socket.emit("draw", {
    id: currentStrokeId,
    color: eraser ? BG : color,
    width: strokeWidth,
    tool: eraser ? "eraser" : "pen",
    point,
  });

  lastPoint = point;
}

function endDraw(evt) {
  if (!drawing) return;
  drawing = false;
  evt && evt.preventDefault();
  socket.emit("draw-end", { id: currentStrokeId });
  currentStrokeId = null;
  lastPoint = null;
}

// Mouse
canvas.addEventListener("mousedown", startDraw);
canvas.addEventListener("mousemove", moveDraw);
window.addEventListener("mouseup", endDraw);

// Touch
canvas.addEventListener("touchstart", startDraw, { passive: false });
canvas.addEventListener("touchmove", moveDraw, { passive: false });
canvas.addEventListener("touchend", endDraw, { passive: false });

/* ---------------- Cursor sharing ---------------- */
let lastCursorSent = 0;
function sendCursor(pos) {
  const now = Date.now();
  if (now - lastCursorSent < 30) return; // throttle ~30ms
  lastCursorSent = now;
  socket.emit("cursor", pos);
}

const remoteCursors = {};
socket.on("cursor", ({ id, username, x, y }) => {
  let el = remoteCursors[id];
  if (!el) {
    el = document.createElement("div");
    el.className = "remote-cursor";
    el.innerHTML = `<span class="dot"></span><span class="name">${escapeHtml(
      username
    )}</span>`;
    cursorLayer.appendChild(el);
    remoteCursors[id] = el;
  }
  el.style.left = x + "px";
  el.style.top = y + "px";
});

/* ---------------- Receiving draw events ---------------- */
socket.on("draw", (data) => {
  // draw the latest segment of the stroke
  if (!window.__lastRemote) window.__lastRemote = {};
  const prev = window.__lastRemote[data.id];
  if (prev) {
    drawSegment(prev, data.point, data.color, data.width);
  }
  window.__lastRemote[data.id] = data.point;
});

socket.on("draw-end", (data) => {
  if (window.__lastRemote) delete window.__lastRemote[data.id];
});

/* ---------------- State (full board) ---------------- */
socket.on("state", (strokes) => {
  window.__strokes = strokes;
  window.__lastRemote = {};
  redrawAll();
});

socket.on("clear", () => {
  window.__strokes = [];
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
});

/* ---------------- Rooms & users ---------------- */
const usernameInput = document.getElementById("username");
const roomSelect = document.getElementById("room-select");
const joinBtn = document.getElementById("join-btn");
const userListEl = document.getElementById("user-list");

joinBtn.addEventListener("click", joinRoom);
roomSelect.addEventListener("change", joinRoom);

function joinRoom() {
  const room = roomSelect.value;
  const username = usernameInput.value.trim() || "Anonymous";
  if (currentRoom) socket.emit("leave-room");
  currentRoom = room;
  socket.emit("join-room", { room, username });
  statusEl.textContent = `Connected to ${room} as ${username}`;
}

socket.on("user-list", (users) => {
  userListEl.innerHTML = "";
  users.forEach((u) => {
    const li = document.createElement("li");
    li.textContent = u;
    userListEl.appendChild(li);
  });
});

socket.on("system", (msg) => {
  addChatMessage({ username: "system", message: msg });
});

/* ---------------- Chat ---------------- */
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message || !currentRoom) return;
  socket.emit("chat", message);
  chatInput.value = "";
});

socket.on("chat", (data) => addChatMessage(data));

function addChatMessage({ username, message }) {
  const div = document.createElement("div");
  div.className = "chat-msg" + (username === "system" ? " system" : "");
  if (username === "system") {
    div.textContent = message;
  } else {
    div.innerHTML = `<span class="who">${escapeHtml(username)}:</span> ${escapeHtml(
      message
    )}`;
  }
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/* ---------------- Toolbar ---------------- */
document.querySelectorAll(".color").forEach((btn) => {
  btn.addEventListener("click", () => {
    color = btn.dataset.color;
    eraser = false;
    document.getElementById("eraser-btn").classList.remove("active");
    document.getElementById("custom-color").value = color;
  });
});

document.getElementById("custom-color").addEventListener("input", (e) => {
  color = e.target.value;
  eraser = false;
  document.getElementById("eraser-btn").classList.remove("active");
});

const sizeInput = document.getElementById("brush-size");
const sizeLabel = document.getElementById("size-label");
sizeInput.addEventListener("input", (e) => {
  brushSize = Number(e.target.value);
  sizeLabel.textContent = brushSize;
});

const eraserBtn = document.getElementById("eraser-btn");
eraserBtn.addEventListener("click", () => {
  eraser = !eraser;
  eraserBtn.classList.toggle("active", eraser);
});

document.getElementById("undo-btn").addEventListener("click", () => {
  if (currentRoom) socket.emit("undo");
});

document.getElementById("redo-btn").addEventListener("click", () => {
  if (currentRoom) socket.emit("redo");
});

document.getElementById("clear-btn").addEventListener("click", () => {
  if (currentRoom) socket.emit("clear");
});

document.getElementById("save-btn").addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = `whiteboard-${currentRoom || "board"}-${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
});

const touchBtn = document.getElementById("touch-btn");
touchBtn.addEventListener("click", () => {
  touchMode = !touchMode;
  touchBtn.classList.toggle("active", touchMode);
  canvas.style.cursor = touchMode ? "none" : "crosshair";
});

/* ---------------- Utils ---------------- */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ---------------- Keyboard shortcuts ---------------- */
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    if (currentRoom) socket.emit("undo");
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
    e.preventDefault();
    if (currentRoom) socket.emit("redo");
  }
});

/* ---------------- Init ---------------- */
resizeCanvas();
statusEl.textContent = "Enter a name and click Join";
