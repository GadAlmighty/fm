import { Telegraf } from 'telegraf';
import { IMessageRepository, IUserRepository, IReactionRepository, ICommunityRepository } from '../domain/repositories';
import { Message } from '../domain/entities';
import { Server } from 'socket.io';

export class ChatService {
    constructor(
        private messageRepo: IMessageRepository,
        private userRepo: IUserRepository,
        private reactionRepo: IReactionRepository,
        private communityRepo: ICommunityRepository,
        private io: Server,
        private bot: Telegraf | null
    ) { }

    // Called when a message comes IN from Telegram (via webhook/polling)
    async handleTelegramMessage(content: string, userId: number, communityId: number, telegramMessageId: string): Promise<Message> {
        const message = await this.messageRepo.create({
            content,
            userId,
            communityId,
            telegramMessageId
        });

        // Emit real-time event
        this.io.to(`community_${communityId}`).emit('message:new', message);

        return message;
    }

    // Called when a message is sent via API (Frontend) - NOTE: This should probably be deprecated if users send via TG directly
    async sendMessage(content: string, userId: number, communityId: number): Promise<Message> {
        // Just save to DB directly. 
        // If the user wants "send to TG", they should use the Telegram Client.
        // This endpoint might be used for "system messages" or if we revert to API-first flow.
        return this.handleTelegramMessage(content, userId, communityId, '');
    }

    async getMessages(communityId: number): Promise<Message[]> {
        return this.messageRepo.findByCommunity(communityId);
    }

    async reactToMessage(messageId: number, userId: number, type: string, value: number): Promise<void> {
        // Find the message
        const message = await this.messageRepo.findById(messageId);
        if (!message) throw new Error('Message not found');

        // Create/update reaction
        await this.reactionRepo.upsert({
            userId,
            messageId,
            type,
            value
        });

        // Update author's score
        await this.userRepo.updateScore(message.userId, value);

        // Emit update
        const updatedMessage = await this.messageRepo.findById(messageId);
        if (updatedMessage) {
            this.io.to(`community_${message.communityId}`).emit('message:update', updatedMessage);
        }
    }

    async reactToMessageByTelegramId(telegramMessageId: string, userId: number, type: string, value: number): Promise<void> {
        const message = await this.messageRepo.findByTelegramId(telegramMessageId);
        if (!message) throw new Error('Message not found');

        await this.reactToMessage(message.id, userId, type, value);
    }

    async removeReaction(messageId: number, userId: number, type: string, value: number): Promise<void> {
        const message = await this.messageRepo.findById(messageId);
        if (!message) throw new Error('Message not found');

        await this.reactionRepo.delete({ userId, messageId, type });
        await this.userRepo.updateScore(message.userId, -value);

        const updatedMessage = await this.messageRepo.findById(messageId);
        if (updatedMessage) {
            this.io.to(`community_${message.communityId}`).emit('message:update', updatedMessage);
        }
    }
}
