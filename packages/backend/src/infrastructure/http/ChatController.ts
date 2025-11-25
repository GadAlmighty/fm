import { Request, Response } from 'express';
import { ChatService } from '../../core/services/ChatService';

export class ChatController {
    constructor(private chatService: ChatService) { }

    getMessages = async (req: Request, res: Response) => {
        try {
            const communityId = parseInt(req.params.id);
            const messages = await this.chatService.getMessages(communityId);
            res.json(messages);
        } catch (error) {
            res.status(500).json({ error: 'Failed to get messages' });
        }
    };

    reactToMessage = async (req: any, res: Response) => {
        try {
            const messageId = parseInt(req.params.id);
            const { type, value } = req.body;
            await this.chatService.reactToMessage(messageId, req.dbUser.id, type, value);
            res.json({ success: true });
        } catch (error) {
            res.status(400).json({ error: 'Failed to react' });
        }
    };
}
