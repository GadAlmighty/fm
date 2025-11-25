export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

export const SOCKET_EVENTS = {
    CONNECT: 'connect',
    DISCONNECT: 'disconnect',
    JOIN: 'join',
    MESSAGE_NEW: 'message:new',
    MESSAGE_UPDATE: 'message:update',
} as const;

export const POLLING_INTERVAL = 3000; // 3 seconds
export const MESSAGE_FETCH_LIMIT = 50;
