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

describe('CommunityController', () => {
    let app: any;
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
        communityId = community.id;
        authToken = generateTestToken(user.id);
    });

    afterAll(async () => {
        await prisma.$disconnect();
    });

    describe('GET /api/community', () => {
        it('should return list of communities', async () => {
            const response = await request(app)
                .get('/api/community')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBe(1);
            expect(response.body[0].name).toBe('Test Community');
        });
    });

    describe('POST /api/community', () => {
        it('should return error message about using bot', async () => {
            await request(app)
                .post('/api/community')
                .set('Authorization', `Bearer ${authToken}`)
                .send({ name: 'New Community' })
                .expect(400);
        });
    });
});
