import { PrismaClient } from '@prisma/client';
import { IMessageRepository } from '../../core/domain/repositories';
import { Message } from '../../core/domain/entities';

export class PrismaMessageRepository implements IMessageRepository {
    constructor(private prisma: PrismaClient) { }

    async create(data: { content: string; userId: number; communityId: number; telegramMessageId?: string }): Promise<Message> {
        return this.prisma.message.create({
            data: {
                content: data.content,
                userId: data.userId,
                communityId: data.communityId,
                telegramMessageId: data.telegramMessageId || null,
            },
            include: { user: true, reactions: true }
        });
    }

    async findByCommunity(communityId: number): Promise<Message[]> {
        return this.prisma.message.findMany({
            where: { communityId },
            include: { user: true, reactions: true },
            orderBy: { createdAt: 'asc' }
        });
    }

    async findByTelegramId(telegramMessageId: string): Promise<Message | null> {
        return this.prisma.message.findUnique({
            where: { telegramMessageId },
            include: { user: true, reactions: true, community: true } // Include community for bot logic
        });
    }

    async findById(id: number): Promise<Message | null> {
        return this.prisma.message.findUnique({
            where: { id },
            include: { user: true, reactions: true, community: true }
        });
    }
}
