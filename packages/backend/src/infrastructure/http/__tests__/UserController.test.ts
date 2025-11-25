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

describe('UserController', () => {
    let app: any;
    let userId: number;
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

        const { user } = await seedTestData(prisma);
        userId = user.id;
        authToken = generateTestToken(userId);
    });

    afterAll(async () => {
        await prisma.$disconnect();
    });

    describe('GET /api/user', () => {
        it('should return user data for authenticated user', async () => {
            const response = await request(app)
                .get('/api/user')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).toHaveProperty('id');
            expect(response.body.telegramId).toBe('12345');
            expect(response.body.score).toBe(10);
        });

        it('should return 401 without auth header', async () => {
            await request(app)
                .get('/api/user')
                .expect(401);
        });
    });
});
