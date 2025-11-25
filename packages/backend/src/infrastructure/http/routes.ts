import express from 'express';
import { authenticateJWT } from '../../auth-jwt';
import { UserService } from '../../core/services/UserService';
import { ChatController } from './ChatController';
import { UserController } from './UserController';
import { SwapController } from './SwapController';
import { CommunityController } from './CommunityController';
import { AuthController } from './AuthController';

export function createRouter(
    chatController: ChatController,
    userController: UserController,
    swapController: SwapController,
    communityController: CommunityController,
    authController: AuthController,
    userService: UserService
) {
    const router = express.Router();

    // Public auth routes (no authentication required)
    router.post('/auth/telegram', authController.loginWithTelegram.bind(authController));

    // Protected routes (require JWT authentication)
    router.use(authenticateJWT);

    // Middleware to fetch user from database and attach to request
    router.use(async (req: any, res, next) => {
        try {
            const user = await userService.getUserById(req.userId);
            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }
            req.dbUser = user;
            next();
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch user' });
        }
    });

    // Auth routes (authenticated)
    router.get('/auth/me', authController.getCurrentUser.bind(authController));
    router.post('/auth/logout', authController.logout.bind(authController));

    // User routes
    router.get('/user', userController.getUser);

    // Community routes
    router.get('/community', communityController.getAllCommunities);
    router.post('/community', communityController.createCommunity);
    router.get('/community/:id', communityController.getCommunityDetails);

    // Chat routes
    router.get('/community/:id/messages', chatController.getMessages);
    router.post('/messages/:id/react', chatController.reactToMessage);

    // Swap routes
    router.get('/swap/signature', swapController.getSignature);

    return router;
}
