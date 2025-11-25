import { ICommunityRepository, IUserRepository } from '../domain/repositories';
import { Community, User } from '../domain/entities';

export class CommunityService {
    constructor(
        private communityRepo: ICommunityRepository,
        private userRepo: IUserRepository
    ) { }

    async getAllCommunities(): Promise<Community[]> {
        return this.communityRepo.findAll();
    }

    async findByChatId(chatId: string): Promise<Community | null> {
        return this.communityRepo.findByChatId(chatId);
    }

    async createCommunity(name: string, telegramChatId: string, createdByUserId: number): Promise<Community> {
        return this.communityRepo.create({
            name,
            telegramChatId,
            createdByUserId
        });
    }

    async getCommunityDetails(id: number): Promise<{ community: Community; topUsers: User[] } | null> {
        const community = await this.communityRepo.findById(id);
        if (!community) return null;

        const topUsers = await this.userRepo.findTopUsersByCommunity(id, 10); // Top 10 users

        return {
            community,
            topUsers
        };
    }
}
