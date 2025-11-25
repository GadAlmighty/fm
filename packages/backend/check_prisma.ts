import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function check() {
    // This will fail at runtime or compile time if the field doesn't exist
    const message = await prisma.message.findFirst({
        where: {
            telegramMessageId: '123'
        }
    });
    console.log('Field exists check passed');
}

check();
