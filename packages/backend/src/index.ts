import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';

// Infrastructure - Database
import { PrismaUserRepository } from './infrastructure/database/PrismaUserRepository';
import { PrismaMessageRepository } from './infrastructure/database/PrismaMessageRepository';
import { PrismaCommunityRepository } from './infrastructure/database/PrismaCommunityRepository';
import { PrismaReactionRepository } from './infrastructure/database/PrismaReactionRepository';

// Core Services
import { ChatService } from './core/services/ChatService';
import { UserService } from './core/services/UserService';
import { SwapService } from './core/services/SwapService';
import { CommunityService } from './core/services/CommunityService';

// Infrastructure - HTTP
import { ChatController } from './infrastructure/http/ChatController';
import { UserController } from './infrastructure/http/UserController';
import { SwapController } from './infrastructure/http/SwapController';
import { CommunityController } from './infrastructure/http/CommunityController';
import { AuthController } from './infrastructure/http/AuthController';
import { createRouter } from './infrastructure/http/routes';

// Infrastructure - Telegram
import { launchBot, bot } from './infrastructure/telegram/bot';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const port = process.env.PORT || 3000;
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x0000000000000000000000000000000000000000000000000000000000000000';

// Composition Root - Dependency Injection
const prisma = new PrismaClient();

// Repositories
const userRepo = new PrismaUserRepository(prisma);
const messageRepo = new PrismaMessageRepository(prisma);
const communityRepo = new PrismaCommunityRepository(prisma);
const reactionRepo = new PrismaReactionRepository(prisma);

// Services
const chatService = new ChatService(messageRepo, userRepo, reactionRepo, communityRepo, io, bot);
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
app.use(cors());
app.use(express.json());
app.use(cookieParser());

// Routes
const router = createRouter(chatController, userController, swapController, communityController, authController, userService);
app.use('/api', router);

// Socket.io
io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);

    socket.on('join', (communityId) => {
        socket.join(`community_${communityId}`);
        console.log(`Socket ${socket.id} joined community_${communityId}`);
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

app.get('/', (req, res) => {
    res.send('Telegram Uniswap Community API');
});

// Graceful shutdown handler
const shutdown = async () => {
    console.log('\nShutting down gracefully...');

    // Stop accepting new connections
    server.close(() => {
        console.log('HTTP server closed');
    });

    // Close database connection
    await prisma.$disconnect();
    console.log('Database connection closed');

    // Stop bot if running
    if (bot) {
        await bot.stop();
        console.log('Telegram bot stopped');
    }

    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Handle uncaught errors
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    shutdown();
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
    launchBot(io, chatService, userService, communityService);
}).on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`\n❌ Port ${port} is already in use!`);
        console.error('Please either:');
        console.error('  1. Stop the other process using this port');
        console.error('  2. Change the PORT in your .env file');
        console.error(`  3. Run: lsof -ti:${port} | xargs kill -9\n`);
        process.exit(1);
    } else {
        console.error('Server error:', error);
        process.exit(1);
    }
});

