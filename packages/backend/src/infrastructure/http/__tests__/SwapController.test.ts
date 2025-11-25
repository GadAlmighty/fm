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

describe('SwapController', () => {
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

    describe('GET /api/swap/signature', () => {
        it('should generate swap signature based on user score', async () => {
            const response = await request(app)
                .get('/api/swap/signature')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).toHaveProperty('limit');
            expect(response.body).toHaveProperty('signature');
            expect(response.body).toHaveProperty('userHash');
            expect(response.body.limit).toBe(1000); // 10 * 100
        });

        it('should return 0 limit for user with 0 score', async () => {
            // Update user score to 0
            await prisma.user.update({
                where: { id: userId },
                data: { score: 0 }
            });

            const response = await request(app)
                .get('/api/swap/signature')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body.limit).toBe(0);
        });

        it('should handle negative scores correctly', async () => {
            await prisma.user.update({
                where: { id: userId },
                data: { score: -5 }
            });

            const response = await request(app)
                .get('/api/swap/signature')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body.limit).toBe(0); // Math.max(0, -5) * 100
        });
    });
});
