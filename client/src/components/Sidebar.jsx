import React, { useRef, useEffect } from 'react';

export default function Sidebar({ users, chatMessages, onSendMessage }) {
    const chatInputRef = useRef(null);
    const messagesEndRef = useRef(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!chatInputRef.current) return;
        const msg = chatInputRef.current.value.trim();
        if (msg) {
            onSendMessage(msg);
            chatInputRef.current.value = '';
        }
    };

    // Auto-scroll messages list to the bottom
    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight;
        }
    }, [chatMessages]);

    return (
        <aside className="sidepanel">
            {/* Online Users */}
            <div className="panel-section">
                <h3>👤 Online Users</h3>
                <ul id="user-list">
                    {users.map((user, idx) => (
                        <li key={idx}>{user}</li>
                    ))}
                </ul>
            </div>

            {/* Chat */}
            <div className="panel-section chat">
                <h3>💬 Chat</h3>
                <div id="chat-messages" ref={messagesEndRef}>
                    {chatMessages.map((msg, idx) => {
                        const isSystem = msg.username === 'system';
                        return (
                            <div
                                key={idx}
                                className={`chat-msg ${isSystem ? 'system' : ''}`}
                            >
                                {isSystem ? (
                                    msg.message
                                ) : (
                                    <>
                                        <span className="who">{msg.username}:</span> {msg.message}
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
                <form id="chat-form" onSubmit={handleSubmit}>
                    <input
                        id="chat-input"
                        type="text"
                        ref={chatInputRef}
                        placeholder="Type a message..."
                    />
                    <button type="submit">Send</button>
                </form>
            </div>
        </aside>
    );
}
