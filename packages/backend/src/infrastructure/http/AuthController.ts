import { Request, Response } from 'express';
import { UserService } from '../../core/services/UserService';
import { verifyAuthStrategy, generateToken } from '../../auth-jwt';

interface TelegramAuthData {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    auth_date: number;
    hash: string;
}

export class AuthController {
    constructor(private userService: UserService) { }

    /**
     * POST /api/auth/telegram
     * Verify Telegram Login Widget data or Mini App initData and create session
     */
    async loginWithTelegram(req: Request, res: Response) {
        try {
            const { authType = 'widget', ...authData } = req.body;

            // Verify Telegram auth data
            // For widget: authData is the object
            // For webapp: authData.initData is the string
            const dataToVerify = authType === 'webapp' ? authData.initData : authData;

            if (!verifyAuthStrategy(authType, dataToVerify)) {
                return res.status(401).json({ error: 'Invalid Telegram authentication data' });
            }

            // Extract user info based on auth type
            let telegramId: string;
            let username: string | undefined;
            let firstName: string | undefined;

            if (authType === 'webapp') {
                const urlParams = new URLSearchParams(authData.initData);
                const userStr = urlParams.get('user');
                if (!userStr) throw new Error('No user data in initData');
                const user = JSON.parse(userStr);
                telegramId = user.id.toString();
                username = user.username;
                firstName = user.first_name;
            } else {
                telegramId = authData.id.toString();
                username = authData.username;
                firstName = authData.first_name;
            }

            // Find or create user
            const user = await this.userService.findOrCreateUser(
                telegramId,
                username,
                firstName
            );

            // Generate JWT token
            const token = generateToken(user.id);

            // Set cookie (optional, for browser sessions)
            res.cookie('token', token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
            });

            // Return token and user data
            res.json({
                token,
                user: {
                    id: user.id,
                    telegramId: user.telegramId,
                    username: user.username,
                    firstName: user.firstName,
                    score: user.score,
                },
            });
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    /**
     * GET /api/auth/me
     * Get current authenticated user
     */
    async getCurrentUser(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;
            const user = await this.userService.getUserById(userId);

            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }

            res.json({
                id: user.id,
                telegramId: user.telegramId,
                username: user.username,
                firstName: user.firstName,
                score: user.score,
            });
        } catch (error) {
            console.error('Get user error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    /**
     * POST /api/auth/logout
     * Clear session
     */
    async logout(req: Request, res: Response) {
        res.clearCookie('token');
        res.json({ message: 'Logged out successfully' });
    }
}
