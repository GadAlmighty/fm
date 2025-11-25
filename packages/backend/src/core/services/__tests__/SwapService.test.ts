import { SwapService } from '../../../core/services/SwapService';
import { IUserRepository } from '../../../core/domain/repositories';
import { User } from '../../../core/domain/entities';

// Mock implementation of IUserRepository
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

    // Helper method for testing
    setUser(user: User) {
        this.users.set(user.id, user);
    }
}

describe('SwapService', () => {
    let swapService: SwapService;
    let mockUserRepo: MockUserRepository;
    const testPrivateKey = '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    beforeEach(() => {
        mockUserRepo = new MockUserRepository();
        swapService = new SwapService(mockUserRepo, testPrivateKey);
    });

    it('should generate signature with correct limit based on user score', async () => {
        // Arrange
        const user: User = {
            id: 1,
            telegramId: '12345',
            username: 'testuser',
            firstName: 'Test',
            walletAddress: null,
            score: 10,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        mockUserRepo.setUser(user);

        // Act
        const result = await swapService.generateSignature(user.id);

        // Assert
        expect(result.limit).toBe(1000); // 10 * 100
        expect(result.signature).toBeDefined();
        expect(result.userHash).toBeDefined();
    });

    it('should return 0 limit for user with negative score', async () => {
        // Arrange
        const user: User = {
            id: 2,
            telegramId: '67890',
            username: 'negativeuser',
            firstName: 'Negative',
            walletAddress: null,
            score: -5,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        mockUserRepo.setUser(user);

        // Act
        const result = await swapService.generateSignature(user.id);

        // Assert
        expect(result.limit).toBe(0); // Math.max(0, -5) * 100
    });

    it('should throw error for non-existent user', async () => {
        // Act & Assert
        await expect(swapService.generateSignature(999)).rejects.toThrow('User not found');
    });
});
