import { User, Message, Community, Reaction } from './entities';

export interface IUserRepository {
    findById(id: number): Promise<User | null>;
    findByTelegramId(telegramId: string): Promise<User | null>;
    create(data: { telegramId: string; username?: string; firstName?: string }): Promise<User>;
    updateScore(userId: number, delta: number): Promise<User>;
    findTopUsersByCommunity(communityId: number, limit: number): Promise<User[]>;
}

export interface ICommunityRepository {
    findById(id: number): Promise<Community | null>;
    findByChatId(chatId: string): Promise<Community | null>;
    create(data: { name: string; telegramChatId: string; createdByUserId: number }): Promise<Community>;
    findAll(): Promise<Community[]>;
}

export interface IMessageRepository {
    create(data: { content: string; userId: number; communityId: number; telegramMessageId?: string }): Promise<Message>;
    findByCommunity(communityId: number): Promise<Message[]>;
    findByTelegramId(telegramMessageId: string): Promise<Message | null>;
    findById(id: number): Promise<Message | null>;
}

export interface IReactionRepository {
    upsert(data: { userId: number; messageId: number; type: string; value: number }): Promise<Reaction>;
    delete(data: { userId: number; messageId: number; type: string }): Promise<void>;
}
