import { CommunityService } from '../CommunityService';
import { ICommunityRepository, IUserRepository } from '../../domain/repositories';
import { Community, User } from '../../domain/entities';

class MockCommunityRepository implements ICommunityRepository {
    private communities: Map<number, Community> = new Map();
    private nextId = 1;

    async findById(id: number): Promise<Community | null> {
        return this.communities.get(id) || null;
    }

    async findByChatId(chatId: string): Promise<Community | null> {
        return Array.from(this.communities.values()).find(c => c.telegramChatId === chatId) || null;
    }

    async create(data: { name: string; telegramChatId: string; createdByUserId: number }): Promise<Community> {
        const community: Community = {
            id: this.nextId++,
            name: data.name,
            telegramChatId: data.telegramChatId,
            createdByUserId: data.createdByUserId,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        this.communities.set(community.id, community);
        return community;
    }

    async findAll(): Promise<Community[]> {
        return Array.from(this.communities.values());
    }
}

class MockUserRepository implements IUserRepository {
    private users: Map<number, User> = new Map();

    async findById(id: number): Promise<User | null> {
        return this.users.get(id) || null;
    }

    async findByTelegramId(telegramId: string): Promise<User | null> {
        return Array.from(this.users.values()).find(u => u.telegramId === telegramId) || null;
    }

    async create(data: { telegramId: string; username?: string; firstName?: string }): Promise<User> {
        const user: User = {
            id: this.users.size + 1,
            telegramId: data.telegramId,
            username: data.username || null,
            firstName: data.firstName || null,
            walletAddress: null,
            score: 0,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        this.users.set(user.id, user);
        return user;
    }

    async updateScore(userId: number, delta: number): Promise<User> {
        const user = this.users.get(userId);
        if (!user) throw new Error('User not found');
        user.score += delta;
        return user;
    }

    async findTopUsersByCommunity(communityId: number, limit: number): Promise<User[]> {
        return Array.from(this.users.values())
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
    }

    setUser(user: User) {
        this.users.set(user.id, user);
    }
}

describe('CommunityService', () => {
    let communityService: CommunityService;
    let mockCommunityRepo: MockCommunityRepository;
    let mockUserRepo: MockUserRepository;

    beforeEach(() => {
        mockCommunityRepo = new MockCommunityRepository();
        mockUserRepo = new MockUserRepository();
        communityService = new CommunityService(mockCommunityRepo, mockUserRepo);
    });

    describe('getAllCommunities', () => {
        it('should return all communities', async () => {
            await mockCommunityRepo.create({
                name: 'Community 1',
                telegramChatId: '-100111',
                createdByUserId: 1
            });
            await mockCommunityRepo.create({
                name: 'Community 2',
                telegramChatId: '-100222',
                createdByUserId: 1
            });

            const communities = await communityService.getAllCommunities();

            expect(communities.length).toBe(2);
            expect(communities[0].name).toBe('Community 1');
            expect(communities[1].name).toBe('Community 2');
        });

        it('should return empty array when no communities exist', async () => {
            const communities = await communityService.getAllCommunities();

            expect(communities.length).toBe(0);
        });
    });

    describe('findByChatId', () => {
        it('should return community by chat ID', async () => {
            await mockCommunityRepo.create({
                name: 'Test Community',
                telegramChatId: '-100123',
                createdByUserId: 1
            });

            const community = await communityService.findByChatId('-100123');

            expect(community).not.toBeNull();
            expect(community!.name).toBe('Test Community');
            expect(community!.telegramChatId).toBe('-100123');
        });

        it('should return null if community not found', async () => {
            const community = await communityService.findByChatId('-100999');

            expect(community).toBeNull();
        });
    });

    describe('createCommunity', () => {
        it('should create a new community', async () => {
            const community = await communityService.createCommunity(
                'New Community',
                '-100456',
                1
            );

            expect(community.name).toBe('New Community');
            expect(community.telegramChatId).toBe('-100456');
            expect(community.createdByUserId).toBe(1);
        });

        it('should persist the community', async () => {
            await communityService.createCommunity('Test', '-100789', 1);

            const found = await communityService.findByChatId('-100789');
            expect(found).not.toBeNull();
            expect(found!.name).toBe('Test');
        });
    });
});
