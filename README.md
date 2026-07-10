# 🎨 Real-Time Collaborative Whiteboard

A real-time, multi-user whiteboard built with **Node.js**, **Express**, **Socket.IO**, and the **HTML Canvas API**. Multiple users can draw, chat, and collaborate live in shared rooms.

## Features

- ✏️ Draw simultaneously with other users (real-time sync)
- 🎨 Brush color picker (presets + custom)
- 📏 Adjustable brush size
- 🧽 Eraser
- ↶ Undo / ↷ Redo (synced across the room)
- 🗑 Clear the board for everyone
- 🏠 Multiple rooms (Room A / B / C)
- 👤 Live online user list
- 🖱️ Live remote cursors with names
- 💬 In-room chat
- 💾 Save the board as a PNG image
- ⌨️ Keyboard shortcuts (`Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Y` redo)
- 📱 Touch support for phones/tablets

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript (Canvas API), Socket.IO client
- **Backend:** Node.js, Express, Socket.IO

## Project Structure

```
whiteboard/
├── server/
│   ├── server.js        # Express + Socket.IO server
│   └── package.json
├── client/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── README.md
```

## Getting Started

### 1. Install dependencies

```bash
cd server
npm install
```

### 2. Start the server

```bash
npm start
```

The server serves the client automatically, so you don't need a separate
static server.

### 3. Open the app

Open your browser to:

```
http://localhost:3000
```

To test collaboration, open the URL in **multiple browser tabs or devices**,
enter a name, pick a room, and click **Join**.

## How It Works

1. A user presses the mouse / touches the canvas → a drawing stroke begins.
2. As the pointer moves, the client sends **coordinate segments**
   (`{ x, y, color, width }`) over a Socket.IO `draw` event.
3. The server stores the stroke in per-room state and **broadcasts** it to the
   other clients in the same room.
4. Every receiving client draws the same segment on its canvas, keeping all
   boards in sync.

Rooms isolate drawings and chat via Socket.IO's `socket.join(room)` and
`io.to(room).emit(...)`. New joiners receive the current board state so they
see what was already drawn.

### Event List

| Event       | Direction        | Purpose                          |
|-------------|------------------|----------------------------------|
| `join-room` | client → server  | Join a room with a username      |
| `leave-room`| client → server  | Leave the current room           |
| `state`     | server → client  | Full board state (on join/undo)  |
| `draw`      | both             | Live drawing segment             |
| `draw-end`  | both             | End of a stroke                  |
| `clear`     | both             | Clear the board                  |
| `undo`      | client → server  | Undo last stroke (room-wide)     |
| `redo`      | client → server  | Redo last undone stroke          |
| `cursor`    | both             | Live cursor position             |
| `chat`      | both             | Chat message                     |
| `user-list` | server → client  | Updated list of online users     |
| `system`    | server → client  | Join/leave notifications         |

## Optional Enhancements (not included)

- **MongoDB** to persist whiteboards across restarts
- **Redis** adapter (`@socket.io/redis-adapter`) to scale across multiple
  server instances
- Shapes, text tool, sticky notes, infinite canvas (zoom/pan), history
  playback, PDF export, dark mode, pressure-sensitive drawing

## License

MIT
