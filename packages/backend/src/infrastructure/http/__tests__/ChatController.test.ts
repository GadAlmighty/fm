import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestApp, clearDatabase, seedTestData, generateTestToken } from './test-utils';

// Set mock token for testing
process.env.TELEGRAM_BOT_TOKEN = 'mock_token';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: 'file:./test.db'
        }
    }
});

describe('ChatController', () => {
    let app: any;
    let userId: number;
    let communityId: number;
    let authToken: string;

    beforeAll(async () => {
        // Run migrations on test database
        const { execSync } = require('child_process');
        execSync('npx prisma migrate deploy', {
            env: { ...process.env, DATABASE_URL: 'file:./test.db' }
        });
    });

    beforeEach(async () => {
        await clearDatabase(prisma);
        const { app: testApp } = createTestApp(prisma);
        app = testApp;

        const { user, community } = await seedTestData(prisma);
        userId = user.id;
        communityId = community.id;
        authToken = generateTestToken(userId);
    });

    afterAll(async () => {
        await prisma.$disconnect();
    });



    describe('GET /api/community/:id/messages', () => {
        it('should return messages for a community', async () => {
            // Create a message directly via database
            await prisma.message.create({
                data: {
                    content: 'Test message',
                    userId: userId,
                    communityId: communityId
                }
            });

            const response = await request(app)
                .get(`/api/community/${communityId}/messages`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBe(1);
            expect(response.body[0].content).toBe('Test message');
        });

        it('should return empty array for community with no messages', async () => {
            const response = await request(app)
                .get(`/api/community/${communityId}/messages`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBe(0);
        });
    });

    describe('POST /api/messages/:id/react', () => {
        let messageId: number;

        beforeEach(async () => {
            // Create message directly via database
            const message = await prisma.message.create({
                data: {
                    content: 'Message to react to',
                    userId: userId,
                    communityId: communityId
                }
            });
            messageId = message.id;
        });

        it('should add a reaction to a message', async () => {
            await request(app)
                .post(`/api/messages/${messageId}/react`)
                .set('Authorization', `Bearer ${authToken}`)
                .send({ type: '👍', value: 1 })
                .expect(200);
        });

        it('should update user score when reacting', async () => {
            const initialUser = await prisma.user.findUnique({ where: { id: userId } });
            const initialScore = initialUser!.score;

            await request(app)
                .post(`/api/messages/${messageId}/react`)
                .set('Authorization', `Bearer ${authToken}`)
                .send({ type: '👍', value: 1 });

            const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
            expect(updatedUser!.score).toBe(initialScore + 1);
        });

        it('should handle negative reactions', async () => {
            const initialUser = await prisma.user.findUnique({ where: { id: userId } });
            const initialScore = initialUser!.score;

            await request(app)
                .post(`/api/messages/${messageId}/react`)
                .set('Authorization', `Bearer ${authToken}`)
                .send({ type: '👎', value: -1 });

            const updatedUser = await prisma.user.findUnique({ where: { id: userId } });
            expect(updatedUser!.score).toBe(initialScore - 1);
        });
    });
});
