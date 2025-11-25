import React, { useState } from 'react';
import { useChat } from '../hooks/useChat';
import { useToast } from '../contexts/ToastContext';
import { LoadingScreen } from './LoadingSpinner';
import { ErrorState } from './ErrorState';

interface ChatScreenProps {
    communityId: number;
    token: string;
    onBack: () => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({ communityId, token, onBack }) => {
    const { messages, loading, error, sendMessage, reactToMessage, refetch } = useChat(communityId, token);
    const { showToast } = useToast();
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);

    const handleSend = async () => {
        if (!input.trim() || sending) return;

        setSending(true);
        try {
            await sendMessage(input);
            setInput('');
        } catch (e) {
            showToast('Failed to send message', 'error');
        } finally {
            setSending(false);
        }
    };

    const handleReact = async (messageId: number, type: string, value: number) => {
        try {
            await reactToMessage(messageId, type, value);
        } catch (e) {
            showToast('Failed to add reaction', 'error');
        }
    };

    if (loading) {
        return <LoadingScreen message="Loading messages..." />;
    }

    if (error) {
        return <ErrorState message={error} onRetry={refetch} />;
    }

    return (
        <div className="flex flex-col h-full bg-gray-900 text-white p-4 rounded-lg shadow-lg">
            <div className="flex items-center mb-4">
                <button onClick={onBack} className="mr-3 text-gray-400 hover:text-white">
                    ←
                </button>
                <h3 className="font-bold text-lg">Community Chat</h3>
            </div>

            <div className="flex-1 overflow-y-auto mb-4 space-y-4">
                {messages.length === 0 ? (
                    <div className="text-center text-gray-500 py-12">
                        <p className="text-4xl mb-2">💬</p>
                        <p>No messages yet</p>
                        <p className="text-sm mt-1">Be the first to say something!</p>
                    </div>
                ) : (
                    messages.map((msg) => (
                        <div key={msg.id} className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">
                                {msg.user.firstName || msg.user.username || `User ${msg.user.telegramId}`}
                            </div>
                            <div className="text-sm">{msg.content}</div>
                            <div className="flex gap-2 mt-2">
                                <button
                                    onClick={() => handleReact(msg.id, '👍', 1)}
                                    className="text-xs bg-gray-700 px-2 py-1 rounded hover:bg-gray-600"
                                >
                                    👍 {msg.reactions.filter(r => r.type === '👍').length}
                                </button>
                                <button
                                    onClick={() => handleReact(msg.id, '👎', -1)}
                                    className="text-xs bg-gray-700 px-2 py-1 rounded hover:bg-gray-600"
                                >
                                    👎 {msg.reactions.filter(r => r.type === '👎').length}
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="flex-1 bg-gray-800 rounded p-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Type a message..."
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    disabled={sending}
                />
                <button
                    onClick={handleSend}
                    className="bg-blue-600 px-4 py-2 rounded hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={sending || !input.trim()}
                >
                    {sending ? 'Sending...' : 'Send'}
                </button>
            </div>
        </div>
    );
};
