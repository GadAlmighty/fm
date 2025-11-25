import { PrismaClient } from '@prisma/client';
import { ICommunityRepository } from '../../core/domain/repositories';
import { Community } from '../../core/domain/entities';

export class PrismaCommunityRepository implements ICommunityRepository {
    constructor(private prisma: PrismaClient) { }

    async findById(id: number): Promise<Community | null> {
        return this.prisma.community.findUnique({ where: { id } });
    }

    async findByChatId(chatId: string): Promise<Community | null> {
        return this.prisma.community.findUnique({ where: { telegramChatId: chatId } });
    }

    async create(data: { name: string; telegramChatId: string; createdByUserId: number }): Promise<Community> {
        return this.prisma.community.create({
            data: {
                name: data.name,
                telegramChatId: data.telegramChatId,
                createdByUserId: data.createdByUserId
            }
        });
    }

    async findAll(): Promise<Community[]> {
        return this.prisma.community.findMany({
            include: { creator: true }
        });
    }
}
