export interface User {
    id: number;
    telegramId: string;
    walletAddress?: string | null;
    username?: string | null;
    firstName?: string | null;
    score: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Community {
    id: number;
    name: string;
    telegramChatId: string;
    createdByUserId: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Reaction {
    id: number;
    type: string;
    value: number;
    messageId: number;
    userId: number;
    createdAt: Date;
}

export interface Message {
    id: number;
    content: string;
    userId: number;
    communityId: number;
    telegramMessageId?: string | null;
    createdAt: Date;
    updatedAt: Date;
    user?: User;
    reactions?: Reaction[];
}
