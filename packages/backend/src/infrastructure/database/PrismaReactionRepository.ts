import { PrismaClient } from '@prisma/client';
import { IReactionRepository } from '../../core/domain/repositories';
import { Reaction } from '../../core/domain/entities';

export class PrismaReactionRepository implements IReactionRepository {
    constructor(private prisma: PrismaClient) { }

    async upsert(data: { userId: number; messageId: number; type: string; value: number }): Promise<Reaction> {
        return this.prisma.reaction.upsert({
            where: {
                userId_messageId_type: {
                    userId: data.userId,
                    messageId: data.messageId,
                    type: data.type
                }
            },
            update: { value: data.value },
            create: {
                userId: data.userId,
                messageId: data.messageId,
                type: data.type,
                value: data.value
            }
        });
    }

    async delete(data: { userId: number; messageId: number; type: string }): Promise<void> {
        await this.prisma.reaction.deleteMany({
            where: {
                userId: data.userId,
                messageId: data.messageId,
                type: data.type
            }
        });
    }
}
