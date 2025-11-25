import { Response } from 'express';
import { SwapService } from '../../core/services/SwapService';

export class SwapController {
    constructor(private swapService: SwapService) { }

    getSignature = async (req: any, res: Response) => {
        try {
            const signature = await this.swapService.generateSignature(req.dbUser.id);
            res.json(signature);
        } catch (error) {
            res.status(400).json({ error: 'Failed to generate signature' });
        }
    };
}
