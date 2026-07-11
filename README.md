# 🎨 Real-Time Collaborative Whiteboard (React + Vite)

A real-time, multi-user whiteboard built with **React**, **Vite**, **Express**, **Socket.IO**, and the **HTML Canvas API**. Multiple users can draw, chat, and collaborate live in shared rooms. The application is set up as a monorepo workspace for clean, simultaneous client and server execution.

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

- **Frontend:** React 18, Vite 5, CSS, HTML5 Canvas API, socket.io-client
- **Backend:** Node.js, Express, Socket.IO (serving compiled React build statically in production)

## Project Structure

```yaml
whiteboard/
├── package.json           # Workspace root runner (concurrent dev, installs workspaces)
├── README.md              # Documentation
├── client/                # React + Vite application
│   ├── index.html         # Vite application entry mount
│   ├── package.json       # React, Vite, and socket.io-client packages
│   ├── vite.config.js     # Reverse proxy WebSocket config
│   └── src/
│       ├── main.jsx       # Virtual DOM bootstrap
│       ├── App.jsx        # App component holding global state & sockets
│       ├── index.css      # Shared styling sheet (identical client design)
│       └── components/   # Reusable UI React subcomponents
│           ├── Topbar.jsx # Header with Room selection & Join trigger
│           ├── Toolbar.jsx# Left side panel brush customizers and canvas actions
│           ├── Canvas.jsx # Direct HTML5 canvas handling and remote drawings
│           └── Sidebar.jsx# User presence lists & Chat log interface
└── server/                # Node.js backend
    ├── server.js          # Live websocket broadcast server
    └── package.json       # Backend server packages
```

## Getting Started

Follow these steps to run the whiteboard application locally.

### 1. Install dependencies

From the project **root** directory, run:

```bash
npm install
```

This will automatically configure the NPM workspaces and download dependencies for both the frontend (`client`) and backend (`server`) concurrently.

### 2. Start the Development Servers

To spin up both the Vite client server and the Express WebSocket backend simultaneously, run:

```bash
npm run dev
```

* **Client URL:** [http://localhost:5173](http://localhost:5173) (Proxies WebSocket traffic seamlessly to the backend).
* **Server URL:** [http://localhost:3000](http://localhost:3000).

To test collaboration, open the client URL in **multiple browser tabs or devices**, set a name, Select a room, and click **Join**.

### 3. Production Build & Server Start

To build the client bundle and start the Express server serving the static files:

```bash
# Build the client into client/dist
npm run build

# Start the Express server
npm run start
```
Go to `http://localhost:3000` to view the built application.

## How It Works

1. A user starts drawing or touching the canvas → a drawing stroke begins.
2. As the pointer drags, the client emits coordinate segments (`{ x, y, color, width }`) over a Socket.IO `draw` event.
3. The server collects the stroke segments for the active room and broadcasts them to the other connected clients in that room.
4. Each peer draws the incoming segments on their canvas in real-time.

Rooms isolate drawings and chat messages via Socket.IO room parameters. Newly connected clients receive the current board history list so their workspace starts in sync.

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

## License

MIT
