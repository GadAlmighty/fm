import { ChatService } from '../ChatService';
import { IMessageRepository, IUserRepository, IReactionRepository, ICommunityRepository } from '../../domain/repositories';
import { Message, User, Reaction, Community } from '../../domain/entities';
import { Server } from 'socket.io';

// Mock implementations
class MockCommunityRepository implements ICommunityRepository {
    private communities: Map<number, Community> = new Map();

    async findById(id: number): Promise<Community | null> {
        return this.communities.get(id) || null;
    }

    async findByChatId(chatId: string): Promise<Community | null> {
        return Array.from(this.communities.values()).find(c => c.telegramChatId === chatId) || null;
    }

    async create(data: { name: string; telegramChatId: string; createdByUserId: number }): Promise<Community> {
        const community: Community = {
            id: this.communities.size + 1,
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

    setCommunity(community: Community) {
        this.communities.set(community.id, community);
    }
}

class MockMessageRepository implements IMessageRepository {
    private messages: Map<number, Message> = new Map();
    private nextId = 1;

    async create(data: { content: string; userId: number; communityId: number; telegramMessageId?: string }): Promise<Message> {
        const message: Message = {
            id: this.nextId++,
            content: data.content,
            userId: data.userId,
            communityId: data.communityId,
            telegramMessageId: data.telegramMessageId || null,
            createdAt: new Date(),
            updatedAt: new Date(),
            reactions: []
        };
        this.messages.set(message.id, message);
        return message;
    }

    async findByCommunity(communityId: number): Promise<Message[]> {
        return Array.from(this.messages.values()).filter(m => m.communityId === communityId);
    }

    async findByTelegramId(telegramMessageId: string): Promise<Message | null> {
        return Array.from(this.messages.values()).find(m => m.telegramMessageId === telegramMessageId) || null;
    }

    async findById(id: number): Promise<Message | null> {
        return this.messages.get(id) || null;
    }

    setMessage(message: Message) {
        this.messages.set(message.id, message);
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

class MockReactionRepository implements IReactionRepository {
    private reactions: Reaction[] = [];

    async upsert(data: { userId: number; messageId: number; type: string; value: number }): Promise<Reaction> {
        const existing = this.reactions.find(
            r => r.userId === data.userId && r.messageId === data.messageId && r.type === data.type
        );

        if (existing) {
            existing.value = data.value;
            return existing;
        }

        const reaction: Reaction = {
            id: this.reactions.length + 1,
            userId: data.userId,
            messageId: data.messageId,
            type: data.type,
            value: data.value,
            createdAt: new Date()
        };
        this.reactions.push(reaction);
        return reaction;
    }

    async delete(data: { userId: number; messageId: number; type: string }): Promise<void> {
        this.reactions = this.reactions.filter(
            r => !(r.userId === data.userId && r.messageId === data.messageId && r.type === data.type)
        );
    }
}

class MockSocketIO {
    private events: Map<string, any[]> = new Map();

    to(room: string) {
        return {
            emit: (event: string, data: any) => {
                const key = `${room}:${event}`;
                if (!this.events.has(key)) {
                    this.events.set(key, []);
                }
                this.events.get(key)!.push(data);
            }
        };
    }

    getEmittedEvents(room: string, event: string): any[] {
        return this.events.get(`${room}:${event}`) || [];
    }
}

describe('ChatService', () => {
    let chatService: ChatService;
    let mockMessageRepo: MockMessageRepository;
    let mockUserRepo: MockUserRepository;
    let mockReactionRepo: MockReactionRepository;
    let mockCommunityRepo: MockCommunityRepository;
    let mockIo: MockSocketIO;

    beforeEach(() => {
        mockMessageRepo = new MockMessageRepository();
        mockUserRepo = new MockUserRepository();
        mockReactionRepo = new MockReactionRepository();
        mockCommunityRepo = new MockCommunityRepository();
        mockIo = new MockSocketIO();

        // Setup default community
        mockCommunityRepo.setCommunity({
            id: 1,
            name: 'Test Community',
            telegramChatId: '12345',
            createdByUserId: 1,
            createdAt: new Date(),
            updatedAt: new Date()
        });

        // Setup default user
        mockUserRepo.setUser({
            id: 1,
            telegramId: '123',
            username: 'testuser',
            firstName: 'Test',
            score: 0,
            walletAddress: null,
            createdAt: new Date(),
            updatedAt: new Date()
        });

        chatService = new ChatService(
            mockMessageRepo,
            mockUserRepo,
            mockReactionRepo,
            mockCommunityRepo,
            mockIo as any as Server,
            null // Mock bot
        );
    });

    describe('sendMessage', () => {
        it('should create a message', async () => {
            const message = await chatService.sendMessage('Hello', 1, 1);

            expect(message.content).toBe('Hello');
            expect(message.userId).toBe(1);
            expect(message.communityId).toBe(1);
        });

        it('should emit message:new event', async () => {
            await chatService.sendMessage('Hello', 1, 1);

            const events = mockIo.getEmittedEvents('community_1', 'message:new');
            expect(events.length).toBe(1);
            expect(events[0].content).toBe('Hello');
        });
    });

    describe('handleTelegramMessage', () => {
        it('should save telegramMessageId', async () => {
            const message = await chatService.handleTelegramMessage('Hello', 1, 1, '12345');

            expect(message.telegramMessageId).toBe('12345');
        });
    });

    describe('getMessages', () => {
        it('should return messages for a community', async () => {
            await chatService.sendMessage('Message 1', 1, 1);
            await chatService.sendMessage('Message 2', 1, 1);
            await chatService.sendMessage('Message 3', 1, 2); // Different community

            const messages = await chatService.getMessages(1);

            expect(messages.length).toBe(2);
            expect(messages[0].content).toBe('Message 1');
            expect(messages[1].content).toBe('Message 2');
        });

        it('should return empty array for community with no messages', async () => {
            const messages = await chatService.getMessages(999);
            expect(messages.length).toBe(0);
        });
    });

    describe('reactToMessage', () => {
        let messageId: number;
        let authorId: number;

        beforeEach(async () => {
            const author: User = {
                id: 1,
                telegramId: '123',
                username: 'author',
                firstName: 'Author',
                walletAddress: null,
                score: 10,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            mockUserRepo.setUser(author);
            authorId = author.id;

            const message = await chatService.sendMessage('Test message', authorId, 1);
            messageId = message.id;
        });

        it('should add a reaction to a message', async () => {
            await chatService.reactToMessage(messageId, 2, '👍', 1);

            // Verify reaction was created (indirectly through score update)
            const author = await mockUserRepo.findById(authorId);
            expect(author!.score).toBe(11); // 10 + 1
        });

        it('should update author score', async () => {
            await chatService.reactToMessage(messageId, 2, '👍', 1);

            const author = await mockUserRepo.findById(authorId);
            expect(author!.score).toBe(11);
        });

        it('should handle negative reactions', async () => {
            await chatService.reactToMessage(messageId, 2, '👎', -1);

            const author = await mockUserRepo.findById(authorId);
            expect(author!.score).toBe(9); // 10 - 1
        });

        it('should emit message:update event', async () => {
            await chatService.reactToMessage(messageId, 2, '👍', 1);

            const events = mockIo.getEmittedEvents('community_1', 'message:update');
            expect(events.length).toBe(1);
        });

        it('should throw error for non-existent message', async () => {
            await expect(chatService.reactToMessage(999, 2, '👍', 1))
                .rejects.toThrow('Message not found');
        });
    });

    describe('reactToMessageByTelegramId', () => {
        it('should find message by telegram ID and react', async () => {
            const author: User = {
                id: 1,
                telegramId: '123',
                username: 'author',
                firstName: 'Author',
                walletAddress: null,
                score: 10,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            mockUserRepo.setUser(author);

            const message = await chatService.handleTelegramMessage('Test', 1, 1, 'tg_123');

            await chatService.reactToMessageByTelegramId('tg_123', 2, '👍', 1);

            const updatedAuthor = await mockUserRepo.findById(1);
            expect(updatedAuthor!.score).toBe(11);
        });

        it('should throw error if message not found', async () => {
            await expect(chatService.reactToMessageByTelegramId('nonexistent', 2, '👍', 1))
                .rejects.toThrow('Message not found');
        });
    });

    describe('removeReaction', () => {
        it('should remove reaction and decrease score', async () => {
            const author: User = {
                id: 1,
                telegramId: '123',
                username: 'author',
                firstName: 'Author',
                walletAddress: null,
                score: 10,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            mockUserRepo.setUser(author);

            const message = await chatService.sendMessage('Test', 1, 1);

            // Add reaction first
            await chatService.reactToMessage(message.id, 2, '👍', 1);
            expect((await mockUserRepo.findById(1))!.score).toBe(11);

            // Remove reaction
            await chatService.removeReaction(message.id, 2, '👍', 1);
            expect((await mockUserRepo.findById(1))!.score).toBe(10);
        });

        it('should emit message:update event', async () => {
            const author: User = {
                id: 1,
                telegramId: '123',
                username: 'author',
                firstName: 'Author',
                walletAddress: null,
                score: 10,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            mockUserRepo.setUser(author);

            const message = await chatService.sendMessage('Test', 1, 1);
            await chatService.removeReaction(message.id, 2, '👍', 1);

            const events = mockIo.getEmittedEvents('community_1', 'message:update');
            expect(events.length).toBeGreaterThan(0);
        });
    });
});
