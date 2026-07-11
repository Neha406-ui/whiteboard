import React, { useEffect, useRef } from 'react';

const BG = '#ffffff';

export default function Canvas({
    canvasRef,
    socket,
    color,
    brushSize,
    eraser,
    touchMode,
    joinedRoom,
    remoteCursors,
    statusText,
}) {
    const lastPointRef = useRef(null);
    const drawingRef = useRef(false);
    const currentStrokeIdRef = useRef(null);

    // Keep latest brush parameters and room in refs to avoid rebuilding canvas event listeners
    const colorRef = useRef(color);
    const brushSizeRef = useRef(brushSize);
    const eraserRef = useRef(eraser);
    const joinedRoomRef = useRef(joinedRoom);

    useEffect(() => {
        colorRef.current = color;
    }, [color]);

    useEffect(() => {
        brushSizeRef.current = brushSize;
    }, [brushSize]);

    useEffect(() => {
        eraserRef.current = eraser;
    }, [eraser]);

    useEffect(() => {
        joinedRoomRef.current = joinedRoom;
    }, [joinedRoom]);

    // Keep stroke history in a ref so drawing operations/resizing can use it
    const strokesRef = useRef([]);

    const drawSegment = (from, to, strokeColor, width) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
    };

    const redrawAll = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = BG;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (strokesRef.current) {
            for (const stroke of strokesRef.current) {
                const c = stroke.tool === 'eraser' ? BG : stroke.color;
                for (let i = 1; i < stroke.points.length; i++) {
                    drawSegment(stroke.points[i - 1], stroke.points[i], c, stroke.width);
                }
            }
        }
    };

    const getPos = (evt) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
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
    };

    const startDraw = (evt) => {
        if (!joinedRoomRef.current) return;
        evt.preventDefault();
        drawingRef.current = true;
        lastPointRef.current = getPos(evt);
        currentStrokeIdRef.current = Date.now() + '-' + Math.random().toString(36).slice(2);
    };

    const lastCursorSentRef = useRef(0);
    const sendCursor = (pos) => {
        if (!socket || !joinedRoomRef.current) return;
        const now = Date.now();
        if (now - lastCursorSentRef.current < 30) return; // throttle ~30ms
        lastCursorSentRef.current = now;
        socket.emit('cursor', pos);
    };

    const moveDraw = (evt) => {
        if (!joinedRoomRef.current) return;
        const pos = getPos(evt);
        sendCursor(pos);

        if (!drawingRef.current) return;
        evt.preventDefault();
        const point = { x: pos.x, y: pos.y };
        const strokeColor = eraserRef.current ? BG : colorRef.current;
        const strokeWidth = eraserRef.current ? brushSizeRef.current * 2 : brushSizeRef.current;

        // Draw locally immediately
        drawSegment(lastPointRef.current, point, strokeColor, strokeWidth);

        // Send to websocket
        socket.emit('draw', {
            id: currentStrokeIdRef.current,
            color: eraserRef.current ? BG : colorRef.current,
            width: strokeWidth,
            tool: eraserRef.current ? 'eraser' : 'pen',
            point,
        });

        lastPointRef.current = point;
    };

    const endDraw = (evt) => {
        if (!drawingRef.current) return;
        drawingRef.current = false;
        evt && evt.preventDefault();
        if (socket) {
            socket.emit('draw-end', { id: currentStrokeIdRef.current });
        }
        currentStrokeIdRef.current = null;
        lastPointRef.current = null;
    };

    // Wire mouse and touch handlers directly (maintaining non-passive listener support for touch scaling)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.addEventListener('mousedown', startDraw);
        canvas.addEventListener('mousemove', moveDraw);
        window.addEventListener('mouseup', endDraw);

        canvas.addEventListener('touchstart', startDraw, { passive: false });
        canvas.addEventListener('touchmove', moveDraw, { passive: false });
        window.addEventListener('touchend', endDraw, { passive: false });

        return () => {
            canvas.removeEventListener('mousedown', startDraw);
            canvas.removeEventListener('mousemove', moveDraw);
            window.removeEventListener('mouseup', endDraw);

            canvas.removeEventListener('touchstart', startDraw);
            canvas.removeEventListener('touchmove', moveDraw);
            window.removeEventListener('touchend', endDraw);
        };
    }, [socket]); // Rebind only on socket updates (e.g. initial connection)

    // Socket listening for draw updates
    useEffect(() => {
        if (!socket) return;

        const lastRemote = {};

        const handleDraw = (data) => {
            const prev = lastRemote[data.id];
            if (prev) {
                drawSegment(prev, data.point, data.color, data.width);
            }
            lastRemote[data.id] = data.point;
        };

        const handleDrawEnd = (data) => {
            delete lastRemote[data.id];
        };

        const handleState = (strokes) => {
            strokesRef.current = strokes;
            for (const k in lastRemote) delete lastRemote[k];
            redrawAll();
        };

        const handleClear = () => {
            strokesRef.current = [];
            redrawAll();
        };

        socket.on('draw', handleDraw);
        socket.on('draw-end', handleDrawEnd);
        socket.on('state', handleState);
        socket.on('clear', handleClear);

        return () => {
            socket.off('draw', handleDraw);
            socket.off('draw-end', handleDrawEnd);
            socket.off('state', handleState);
            socket.off('clear', handleClear);
        };
    }, [socket]);

    // Window resize observer
    useEffect(() => {
        const handleResize = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const rect = canvas.parentElement.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            redrawAll();
        };

        window.addEventListener('resize', handleResize);
        handleResize(); // trigger initial resize on render

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    return (
        <main className="canvas-wrap">
            <canvas
                ref={canvasRef}
                id="board"
                style={{ cursor: touchMode ? 'none' : 'crosshair' }}
            />
            <div id="cursor-layer">
                {Object.entries(remoteCursors).map(([id, cursor]) => (
                    <div
                        key={id}
                        className="remote-cursor"
                        style={{ left: cursor.x, top: cursor.y }}
                    >
                        <span className="dot" />
                        <span className="name">{cursor.username}</span>
                    </div>
                ))}
            </div>
            <div id="status" className="status">
                {statusText}
            </div>
        </main>
    );
}
