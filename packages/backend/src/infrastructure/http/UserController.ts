import { Response } from 'express';
import { UserService } from '../../core/services/UserService';

export class UserController {
    constructor(private userService: UserService) { }

    getUser = async (req: any, res: Response) => {
        try {
            res.json(req.dbUser);
        } catch (error) {
            res.status(500).json({ error: 'Failed to get user' });
        }
    };
}
