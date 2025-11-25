import { Request, Response } from 'express';
import { CommunityService } from '../../core/services/CommunityService';

export class CommunityController {
    constructor(private communityService: CommunityService) { }

    getAllCommunities = async (req: Request, res: Response) => {
        try {
            const communities = await this.communityService.getAllCommunities();
            res.json(communities);
        } catch (error) {
            res.status(500).json({ error: 'Failed to get communities' });
        }
    };

    createCommunity = async (req: Request, res: Response) => {
        res.status(400).json({
            error: 'Please create communities by adding our bot to your Telegram group and promoting it to admin.'
        });
    };

    getCommunityDetails = async (req: Request, res: Response) => {
        try {
            const id = parseInt(req.params.id);
            const details = await this.communityService.getCommunityDetails(id);

            if (!details) {
                res.status(404).json({ error: 'Community not found' });
                return;
            }

            res.json(details);
        } catch (error) {
            res.status(500).json({ error: 'Failed to get community details' });
        }
    };
}
