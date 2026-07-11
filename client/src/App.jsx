import React, { useState, useEffect, useMemo, useRef } from 'react';
import io from 'socket.io-client';
import Topbar from './components/Topbar';
import Toolbar from './components/Toolbar';
import Canvas from './components/Canvas';
import Sidebar from './components/Sidebar';

export default function App() {
    const [username, setUsername] = useState('');
    const [room, setRoom] = useState('Room A');
    const [joinedRoom, setJoinedRoom] = useState(null);
    const [statusText, setStatusText] = useState('Enter a name and click Join');

    // Brush settings
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(5);
    const [eraser, setEraser] = useState(false);
    const [touchMode, setTouchMode] = useState(false);

    // Sidebar settings
    const [users, setUsers] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);
    const [remoteCursors, setRemoteCursors] = useState({});

    // Establish and keep the WebSocket client instance
    const socket = useMemo(() => io(), []);

    // Ref to canvas DOM element for PNG downloads
    const canvasRef = useRef(null);

    // Handle socket interactions
    useEffect(() => {
        socket.on('user-list', (roomUsers) => {
            setUsers(roomUsers);
        });

        socket.on('system', (msg) => {
            setChatMessages((prev) => [...prev, { username: 'system', message: msg }]);
        });

        socket.on('chat', (data) => {
            setChatMessages((prev) => [...prev, data]);
        });

        socket.on('cursor', ({ id, username: remoteUser, x, y }) => {
            setRemoteCursors((prev) => ({
                ...prev,
                [id]: { username: remoteUser, x, y },
            }));
        });

        return () => {
            socket.off('user-list');
            socket.off('system');
            socket.off('chat');
            socket.off('cursor');
        };
    }, [socket]);

    // Handle keyboard shortcuts (Ctrl+Z for Undo, Ctrl+Y for Redo)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT') return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (joinedRoom) socket.emit('undo');
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                if (joinedRoom) socket.emit('redo');
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [joinedRoom, socket]);

    // Action methods
    const handleJoin = (enteredUsername, chosenRoom) => {
        const formattedUsername = enteredUsername.trim() || 'Anonymous';
        if (joinedRoom) {
            socket.emit('leave-room');
        }
        setJoinedRoom(chosenRoom);
        setStatusText(`Connected to ${chosenRoom} as ${formattedUsername}`);
        socket.emit('join-room', { room: chosenRoom, username: formattedUsername });

        // Reset messages and cursors for clean switch
        setChatMessages([]);
        setRemoteCursors({});
    };

    const handleSendMessage = (msg) => {
        if (!joinedRoom) return;
        socket.emit('chat', msg);
    };

    const handleUndo = () => {
        if (joinedRoom) socket.emit('undo');
    };

    const handleRedo = () => {
        if (joinedRoom) socket.emit('redo');
    };

    const handleClear = () => {
        if (joinedRoom) socket.emit('clear');
    };

    const handleSave = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `whiteboard-${joinedRoom || 'board'}-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    return (
        <>
            <Topbar
                username={username}
                setUsername={setUsername}
                room={room}
                setRoom={setRoom}
                onJoin={handleJoin}
            />
            <div className="layout">
                <Toolbar
                    color={color}
                    setColor={setColor}
                    brushSize={brushSize}
                    setBrushSize={setBrushSize}
                    eraser={eraser}
                    setEraser={setEraser}
                    touchMode={touchMode}
                    setTouchMode={setTouchMode}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onClear={handleClear}
                    onSave={handleSave}
                />
                <Canvas
                    canvasRef={canvasRef}
                    socket={socket}
                    color={color}
                    brushSize={brushSize}
                    eraser={eraser}
                    touchMode={touchMode}
                    joinedRoom={joinedRoom}
                    remoteCursors={remoteCursors}
                    statusText={statusText}
                />
                <Sidebar
                    users={users}
                    chatMessages={chatMessages}
                    onSendMessage={handleSendMessage}
                />
            </div>
        </>
    );
}
