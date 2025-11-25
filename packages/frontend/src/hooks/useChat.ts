import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import type { Message } from '../types';
import { apiClient, ApiError } from '../services/api';
import { SOCKET_URL, SOCKET_EVENTS } from '../config/constants';

export const useChat = (communityId: number, token: string) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchMessages = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await apiClient.get<Message[]>(
                `/community/${communityId}/messages`,
                token
            );
            setMessages(data);
        } catch (e) {
            const errorMessage = e instanceof ApiError ? e.message : 'Failed to fetch messages';
            setError(errorMessage);
            console.error('Failed to fetch messages:', e);
        } finally {
            setLoading(false);
        }
    }, [communityId, token]);

    useEffect(() => {
        fetchMessages();

        const newSocket = io(SOCKET_URL);

        newSocket.on(SOCKET_EVENTS.CONNECT, () => {
            console.log('Connected to socket server');
            newSocket.emit(SOCKET_EVENTS.JOIN, communityId);
        });

        newSocket.on(SOCKET_EVENTS.MESSAGE_NEW, (message: Message) => {
            setMessages((prev) => [...prev, message]);
        });

        newSocket.on(SOCKET_EVENTS.MESSAGE_UPDATE, (updatedMessage: Message) => {
            setMessages((prev) =>
                prev.map((msg) => msg.id === updatedMessage.id ? updatedMessage : msg)
            );
        });

        return () => {
            newSocket.disconnect();
        };
    }, [communityId, fetchMessages]);

    const sendMessage = async (content: string): Promise<boolean> => {
        if (!content.trim()) return false;
        try {
            await apiClient.post(
                `/community/${communityId}/messages`,
                token,
                { content }
            );
            return true;
        } catch (e) {
            console.error('Failed to send message:', e);
            throw e;
        }
    };

    const reactToMessage = async (messageId: number, type: string, value: number): Promise<boolean> => {
        try {
            await apiClient.post(
                `/messages/${messageId}/react`,
                token,
                { type, value }
            );
            return true;
        } catch (e) {
            console.error('Failed to react:', e);
            throw e;
        }
    };

    return { messages, loading, error, sendMessage, reactToMessage, refetch: fetchMessages };
};
