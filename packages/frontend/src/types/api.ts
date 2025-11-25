// Shared types between frontend and backend
// These should match the backend domain entities

export interface User {
    id: number;
    telegramId: string;
    username: string | null;
    firstName: string | null;
    walletAddress: string | null;
    score: number;
    createdAt: Date | string;
    updatedAt: Date | string;
}

export interface Community {
    id: number;
    name: string;
    telegramChatId: string;
    createdByUserId: number;
    createdAt: Date | string;
    updatedAt: Date | string;
}

export interface Reaction {
    id: number;
    userId: number;
    messageId: number;
    type: string;
    value: number;
    createdAt: Date | string;
}

export interface Message {
    id: number;
    content: string;
    userId: number;
    communityId: number;
    telegramMessageId: string | null;
    createdAt: Date | string;
    updatedAt: Date | string;
    user: User;
    reactions: Reaction[];
}

// API Response types
export interface SwapSignatureResponse {
    limit: number;
    signature: string;
    userHash: string;
}

export interface ApiErrorResponse {
    error: string;
}
