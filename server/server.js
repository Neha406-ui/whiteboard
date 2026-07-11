const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve the static client files
app.use(express.static(path.join(__dirname, "..", "client", "dist")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "client", "dist", "index.html"));
});

// ---- Room state ----
// rooms: Map<roomName, { users: Map<socketId, username>, strokes: [], redo: [] }>
const rooms = new Map();

function getRoom(name) {
  if (!rooms.has(name)) {
    rooms.set(name, { users: new Map(), strokes: [], redo: [] });
  }
  return rooms.get(name);
}

function userList(room) {
  return Array.from(room.users.values());
}

function broadcastUserList(roomName) {
  const room = getRoom(roomName);
  io.to(roomName).emit("user-list", userList(room));
}

io.on("connection", (socket) => {
  let currentRoom = null;
  let currentUser = "Anonymous";

  socket.on("join-room", ({ room, username }) => {
    if (currentRoom) {
      // already in a room, leave first
      leaveCurrentRoom();
    }
    currentRoom = room;
    currentUser = username || `User-${socket.id.slice(0, 4)}`;
    const roomState = getRoom(room);
    socket.join(room);
    roomState.users.set(socket.id, currentUser);

    // Send current board state to the joining user
    socket.emit("state", roomState.strokes);
    // Notify everyone in the room about the new user + updated list
    broadcastUserList(room);
    io.to(room).emit("system", `${currentUser} joined ${room}`);
  });

  function leaveCurrentRoom() {
    if (!currentRoom) return;
    const roomState = rooms.get(currentRoom);
    if (roomState) {
      roomState.users.delete(socket.id);
      socket.leave(currentRoom);
      if (roomState.users.size === 0) {
        // optional: keep history; comment next line to persist empty rooms
        rooms.delete(currentRoom);
      } else {
        broadcastUserList(currentRoom);
        io.to(currentRoom).emit("system", `${currentUser} left ${currentRoom}`);
      }
    }
    currentRoom = null;
  }

  socket.on("leave-room", leaveCurrentRoom);

  // Live drawing segment
  socket.on("draw", (data) => {
    if (!currentRoom) return;
    const roomState = getRoom(currentRoom);
    // Append segment to its stroke
    let stroke = roomState.strokes.find((s) => s.id === data.id);
    if (!stroke) {
      stroke = {
        id: data.id,
        color: data.color,
        width: data.width,
        tool: data.tool,
        points: [],
      };
      roomState.strokes.push(stroke);
    }
    stroke.points.push(data.point);
    // broadcast to others in the room (instant sync)
    socket.to(currentRoom).emit("draw", { ...data, username: currentUser });
  });

  // Finish a stroke
  socket.on("draw-end", (data) => {
    if (!currentRoom) return;
    // A new stroke invalidates any redo history
    getRoom(currentRoom).redo = [];
    socket.to(currentRoom).emit("draw-end", { ...data, username: currentUser });
  });

  // Clear board
  socket.on("clear", () => {
    if (!currentRoom) return;
    const roomState = getRoom(currentRoom);
    roomState.strokes = [];
    io.to(currentRoom).emit("clear");
  });

  // Undo last stroke
  socket.on("undo", () => {
    if (!currentRoom) return;
    const roomState = getRoom(currentRoom);
    const removed = roomState.strokes.pop();
    if (removed) roomState.redo.push(removed);
    io.to(currentRoom).emit("state", roomState.strokes);
  });

  // Redo last undone stroke
  socket.on("redo", () => {
    if (!currentRoom) return;
    const roomState = getRoom(currentRoom);
    const restored = roomState.redo.pop();
    if (restored) roomState.strokes.push(restored);
    io.to(currentRoom).emit("state", roomState.strokes);
  });

  // Cursor position
  socket.on("cursor", (pos) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit("cursor", {
      id: socket.id,
      username: currentUser,
      x: pos.x,
      y: pos.y,
    });
  });

  // Chat
  socket.on("chat", (message) => {
    if (!currentRoom) return;
    io.to(currentRoom).emit("chat", {
      username: currentUser,
      message,
      time: Date.now(),
    });
  });

  socket.on("disconnect", () => {
    leaveCurrentRoom();
  });
});

server.listen(PORT, () => {
  console.log(`Whiteboard server running at http://localhost:${PORT}`);
});
