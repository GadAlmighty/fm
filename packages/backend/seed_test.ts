import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    // Create Mock User
    const user = await prisma.user.upsert({
        where: { telegramId: '12345' },
        update: {},
        create: {
            telegramId: '12345',
            score: 100,
        },
    });

    console.log('Created User:', user);

    // Create Mock Communities
    const c1 = await prisma.community.upsert({
        where: { telegramChatId: 'test_group_1' },
        update: {},
        create: {
            name: 'Demo Community 🚀',
            telegramChatId: 'test_group_1',
            createdByUserId: user.id,
        },
    });

    const c2 = await prisma.community.upsert({
        where: { telegramChatId: 'test_group_2' },
        update: {},
        create: {
            name: 'Uniswap Alpha 🦄',
            telegramChatId: 'test_group_2',
            createdByUserId: user.id,
        },
    });

    console.log('Created Communities:', c1, c2);
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
