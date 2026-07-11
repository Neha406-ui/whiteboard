import React from 'react';

export default function Topbar({ username, setUsername, room, setRoom, onJoin }) {
    const handleJoinClick = () => {
        onJoin(username, room);
    };

    const handleRoomChange = (e) => {
        const selectedRoom = e.target.value;
        setRoom(selectedRoom);
        onJoin(username, selectedRoom);
    };

    return (
        <header className="topbar">
            <h1>🎨 Whiteboard</h1>
            <div className="join-controls">
                <input
                    id="username"
                    type="text"
                    placeholder="Your name"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                />
                <select id="room-select" value={room} onChange={handleRoomChange}>
                    <option value="Room A">Room A</option>
                    <option value="Room B">Room B</option>
                    <option value="Room C">Room C</option>
                </select>
                <button id="join-btn" onClick={handleJoinClick}>
                    Join
                </button>
            </div>
        </header>
    );
}
