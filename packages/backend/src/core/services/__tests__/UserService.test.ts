import { UserService } from '../UserService';
import { IUserRepository } from '../../domain/repositories';
import { User } from '../../domain/entities';

class MockUserRepository implements IUserRepository {
    private users: Map<number, User> = new Map();
    private nextId = 1;

    async findById(id: number): Promise<User | null> {
        return this.users.get(id) || null;
    }

    async findByTelegramId(telegramId: string): Promise<User | null> {
        return Array.from(this.users.values()).find(u => u.telegramId === telegramId) || null;
    }

    async create(data: { telegramId: string; username?: string; firstName?: string }): Promise<User> {
        const user: User = {
            id: this.nextId++,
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
}

describe('UserService', () => {
    let userService: UserService;
    let mockUserRepo: MockUserRepository;

    beforeEach(() => {
        mockUserRepo = new MockUserRepository();
        userService = new UserService(mockUserRepo);
    });

    describe('findOrCreateUser', () => {
        it('should return existing user if found', async () => {
            const existingUser = await mockUserRepo.create({
                telegramId: '12345',
                username: 'testuser',
                firstName: 'Test'
            });

            const user = await userService.findOrCreateUser('12345', 'testuser', 'Test');

            expect(user.id).toBe(existingUser.id);
            expect(user.telegramId).toBe('12345');
        });

        it('should create new user if not found', async () => {
            const user = await userService.findOrCreateUser('67890', 'newuser', 'New');

            expect(user.telegramId).toBe('67890');
            expect(user.username).toBe('newuser');
            expect(user.firstName).toBe('New');
            expect(user.score).toBe(0);
        });

        it('should handle optional username and firstName', async () => {
            const user = await userService.findOrCreateUser('11111');

            expect(user.telegramId).toBe('11111');
            expect(user.username).toBeNull();
            expect(user.firstName).toBeNull();
        });

        it('should not create duplicate users', async () => {
            const user1 = await userService.findOrCreateUser('12345', 'user1', 'User');
            const user2 = await userService.findOrCreateUser('12345', 'user1', 'User');

            expect(user1.id).toBe(user2.id);
        });
    });

    describe('getUser', () => {
        it('should return user by telegram ID', async () => {
            await mockUserRepo.create({
                telegramId: '12345',
                username: 'testuser',
                firstName: 'Test'
            });

            const user = await userService.getUser('12345');

            expect(user).not.toBeNull();
            expect(user!.telegramId).toBe('12345');
        });

        it('should return null if user not found', async () => {
            const user = await userService.getUser('nonexistent');

            expect(user).toBeNull();
        });
    });
});
