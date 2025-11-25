import { Telegraf } from 'telegraf';
import { Server } from 'socket.io';
import { ChatService } from '../../core/services/ChatService';
import { UserService } from '../../core/services/UserService';
import { CommunityService } from '../../core/services/CommunityService';

const botToken = process.env.TELEGRAM_BOT_TOKEN;

if (!botToken) {
    console.warn('TELEGRAM_BOT_TOKEN not set, bot will not start');
}

export const bot = botToken ? new Telegraf(botToken) : null;

export const launchBot = (
    io: Server,
    chatService: ChatService,
    userService: UserService,
    communityService: CommunityService
) => {
    if (bot) {
        // Handle when bot is added to a group or promoted
        bot.on('my_chat_member', async (ctx) => {
            const { chat, from, new_chat_member, old_chat_member } = ctx.update.my_chat_member;

            const isNowAdmin = new_chat_member.status === 'administrator';
            const wasAdmin = old_chat_member.status === 'administrator';
            const isMember = new_chat_member.status === 'member';

            if (chat.type !== 'group' && chat.type !== 'supergroup') return;

            console.log(`Bot status changed in ${chat.title} (${chat.id}): ${old_chat_member.status} -> ${new_chat_member.status}`);

            try {
                const user = await userService.getUser(from.id.toString());

                if (!user) {
                    console.log(`User ${from.id} not found in DB. Cannot create community.`);
                    if (isNowAdmin || isMember) {
                        await ctx.telegram.sendMessage(chat.id, "⚠️ I don't recognize the creator. Please login to the Uniswap Community App first, then add me again.");
                    }
                    return;
                }

                if (isNowAdmin && !wasAdmin) {
                    const existingCommunity = await communityService.findByChatId(chat.id.toString());

                    if (existingCommunity) {
                        await ctx.telegram.sendMessage(chat.id, "✅ Community settings updated! I am now an admin.");
                    } else {
                        await communityService.createCommunity(
                            chat.title || 'Untitled Community',
                            chat.id.toString(),
                            user.id
                        );
                        await ctx.telegram.sendMessage(chat.id, "🎉 Community successfully created and linked to the Uniswap Community App!");
                    }
                } else if (isMember && old_chat_member.status === 'left') {
                    await ctx.telegram.sendMessage(chat.id, "👋 Hello! Please promote me to **Admin** to finalize the Community setup.");
                }
            } catch (error) {
                console.error('Error handling my_chat_member:', error);
            }
        });

        // Handle text messages
        bot.on('text', async (ctx) => {
            if (ctx.chat.type !== 'group' && ctx.chat.type !== 'supergroup') return;

            try {
                if (!ctx.from) return;
                const telegramId = ctx.from.id.toString();
                const content = ctx.message.text;
                const chatId = ctx.chat.id.toString();

                const community = await communityService.findByChatId(chatId);
                if (!community) return;

                const user = await userService.findOrCreateUser(
                    telegramId,
                    ctx.from.username,
                    ctx.from.first_name
                );

                await chatService.handleTelegramMessage(
                    content,
                    user.id,
                    community.id,
                    ctx.message.message_id.toString()
                );

            } catch (e) {
                console.error('Error handling text message:', e);
            }
        });

        // Handle reactions
        bot.on('message_reaction', async (ctx) => {
            try {
                const { message_id, new_reaction, old_reaction, user: fromUser } = ctx.update.message_reaction;

                if (!fromUser) return;

                const user = await userService.findOrCreateUser(
                    fromUser.id.toString(),
                    fromUser.username,
                    fromUser.first_name
                );

                const newReaction = new_reaction[0];
                const oldReaction = old_reaction[0];

                const newEmoji = newReaction && newReaction.type === 'emoji' ? newReaction.emoji : null;
                const oldEmoji = oldReaction && oldReaction.type === 'emoji' ? oldReaction.emoji : null;

                if (newEmoji) {
                    const value = newEmoji === '👎' ? -1 : 1;
                    await chatService.reactToMessageByTelegramId(
                        message_id.toString(),
                        user.id,
                        newEmoji,
                        value
                    );
                } else if (oldEmoji) {
                    // For removal, we need to find the message first
                    const value = oldEmoji === '👎' ? -1 : 1;
                    const message = await chatService['messageRepo'].findByTelegramId(message_id.toString());
                    if (message) {
                        await chatService.removeReaction(message.id, user.id, oldEmoji, value);
                    }
                }

            } catch (e) {
                console.error('Error handling reaction:', e);
            }
        });

        // Simple start command
        bot.start((ctx) => ctx.reply('Welcome! Add me to your group to create a community.'));

        bot.launch().then(() => {
            console.log('Telegram Bot started');
        }).catch(err => {
            console.error('Failed to start Telegram Bot:', err);
        });

        process.once('SIGINT', () => bot.stop('SIGINT'));
        process.once('SIGTERM', () => bot.stop('SIGTERM'));
    }
};
