import { PrismaClient } from '@prisma/client';
import { IUserRepository } from '../../core/domain/repositories';
import { User } from '../../core/domain/entities';

export class PrismaUserRepository implements IUserRepository {
    constructor(private prisma: PrismaClient) { }

    async findById(id: number): Promise<User | null> {
        return this.prisma.user.findUnique({ where: { id } });
    }

    async findByTelegramId(telegramId: string): Promise<User | null> {
        return this.prisma.user.findUnique({ where: { telegramId } });
    }

    async create(data: { telegramId: string; username?: string; firstName?: string }): Promise<User> {
        return this.prisma.user.create({
            data: {
                telegramId: data.telegramId,
                username: data.username || null,
                firstName: data.firstName || null,
            }
        });
    }

    async updateScore(userId: number, delta: number): Promise<User> {
        return this.prisma.user.update({
            where: { id: userId },
            data: { score: { increment: delta } }
        });
    }

    async findTopUsersByCommunity(communityId: number, limit: number): Promise<User[]> {
        return this.prisma.user.findMany({
            where: {
                messages: {
                    some: {
                        communityId: communityId
                    }
                }
            },
            orderBy: {
                score: 'desc'
            },
            take: limit
        });
    }
}
