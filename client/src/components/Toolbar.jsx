import React from 'react';

const PRESETS = ['#000000', '#ff0000', '#00aa00', '#0000ff', '#ffaa00', '#aa00ff'];

export default function Toolbar({
    color,
    setColor,
    brushSize,
    setBrushSize,
    eraser,
    setEraser,
    touchMode,
    setTouchMode,
    onUndo,
    onRedo,
    onClear,
    onSave,
}) {
    const handlePresetColor = (preset) => {
        setColor(preset);
        setEraser(false);
    };

    const handleCustomColor = (e) => {
        setColor(e.target.value);
        setEraser(false);
    };

    const handleEraserToggle = () => {
        setEraser((prev) => !prev);
    };

    const handleTouchToggle = () => {
        setTouchMode((prev) => !prev);
    };

    return (
        <aside className="toolbar">
            {/* Colors group */}
            <div className="tool-group">
                <label>Colors</label>
                <div className="colors">
                    {PRESETS.map((p) => (
                        <button
                            key={p}
                            className="color"
                            style={{ background: p }}
                            onClick={() => handlePresetColor(p)}
                            type="button"
                        />
                    ))}
                    <input
                        type="color"
                        id="custom-color"
                        value={color}
                        onChange={handleCustomColor}
                        title="Custom color"
                    />
                </div>
            </div>

            {/* Brush Size group */}
            <div className="tool-group">
                <label>
                    Brush Size <span id="size-label">{brushSize}</span>
                </label>
                <input
                    type="range"
                    id="brush-size"
                    min="1"
                    max="40"
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                />
            </div>

            {/* Eraser */}
            <div className="tool-group">
                <button
                    id="eraser-btn"
                    className={`toggle ${eraser ? 'active' : ''}`}
                    onClick={handleEraserToggle}
                    type="button"
                >
                    🧽 Eraser
                </button>
            </div>

            {/* Undo/Redo */}
            <div className="tool-group">
                <button id="undo-btn" onClick={onUndo} type="button">
                    ↶ Undo
                </button>
                <button id="redo-btn" onClick={onRedo} type="button">
                    ↷ Redo
                </button>
            </div>

            {/* Clear/Save */}
            <div className="tool-group">
                <button id="clear-btn" className="danger" onClick={onClear} type="button">
                    🗑 Clear
                </button>
                <button id="save-btn" onClick={onSave} type="button">
                    💾 Save PNG
                </button>
            </div>

            {/* Touch Mode */}
            <div className="tool-group">
                <button
                    id="touch-btn"
                    className={`toggle ${touchMode ? 'active' : ''}`}
                    onClick={handleTouchToggle}
                    type="button"
                >
                    📱 Touch Mode
                </button>
            </div>
        </aside>
    );
}
