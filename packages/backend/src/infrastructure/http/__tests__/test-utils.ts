import express from 'express';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { createServer } from 'http';

// Infrastructure - Database
import { PrismaUserRepository } from '../../database/PrismaUserRepository';
import { PrismaMessageRepository } from '../../database/PrismaMessageRepository';
import { PrismaCommunityRepository } from '../../database/PrismaCommunityRepository';
import { PrismaReactionRepository } from '../../database/PrismaReactionRepository';

// Core Services
import { ChatService } from '../../../core/services/ChatService';
import { UserService } from '../../../core/services/UserService';
import { SwapService } from '../../../core/services/SwapService';
import { CommunityService } from '../../../core/services/CommunityService';

// Infrastructure - HTTP
import { ChatController } from '../ChatController';
import { UserController } from '../UserController';
import { SwapController } from '../SwapController';
import { CommunityController } from '../CommunityController';
import { createRouter } from '../routes';
import { AuthController } from '../AuthController';
import { generateToken } from '../../../auth-jwt';

const PRIVATE_KEY = '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export function generateTestToken(userId: number): string {
    return generateToken(userId);
}

export function createTestApp(prisma: PrismaClient) {
    const app = express();
    const server = createServer(app);
    const io = new Server(server);

    // Repositories
    const userRepo = new PrismaUserRepository(prisma);
    const messageRepo = new PrismaMessageRepository(prisma);
    const communityRepo = new PrismaCommunityRepository(prisma);
    const reactionRepo = new PrismaReactionRepository(prisma);

    // Services
    const chatService = new ChatService(messageRepo, userRepo, reactionRepo, communityRepo, io, null);
    const userService = new UserService(userRepo);
    const swapService = new SwapService(userRepo, PRIVATE_KEY);
    const communityService = new CommunityService(communityRepo, userRepo);

    // Controllers
    const chatController = new ChatController(chatService);
    const userController = new UserController(userService);
    const swapController = new SwapController(swapService);
    const communityController = new CommunityController(communityService);
    const authController = new AuthController(userService);

    // Middleware
    app.use(express.json());

    // Routes
    const router = createRouter(chatController, userController, swapController, communityController, authController, userService);
    app.use('/api', router);

    return { app, server, io };
}

export async function clearDatabase(prisma: PrismaClient) {
    await prisma.reaction.deleteMany();
    await prisma.message.deleteMany();
    await prisma.community.deleteMany();
    await prisma.user.deleteMany();
}

export async function seedTestData(prisma: PrismaClient) {
    const user = await prisma.user.upsert({
        where: { telegramId: '12345' },
        update: {
            username: 'testuser',
            firstName: 'Test',
            score: 10
        },
        create: {
            telegramId: '12345',
            username: 'testuser',
            firstName: 'Test',
            score: 10
        }
    });

    const community = await prisma.community.upsert({
        where: { telegramChatId: '-100123456789' },
        update: {
            name: 'Test Community',
            createdByUserId: user.id
        },
        create: {
            name: 'Test Community',
            telegramChatId: '-100123456789',
            createdByUserId: user.id
        }
    });

    return { user, community };
}
