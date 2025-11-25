import { IUserRepository } from '../domain/repositories';
import { User } from '../domain/entities';

export class UserService {
    constructor(private userRepo: IUserRepository) { }

    async findOrCreateUser(telegramId: string, username?: string, firstName?: string): Promise<User> {
        let user = await this.userRepo.findByTelegramId(telegramId);

        if (!user) {
            user = await this.userRepo.create({
                telegramId,
                username,
                firstName
            });
        }

        return user;
    }

    async getUser(telegramId: string): Promise<User | null> {
        return this.userRepo.findByTelegramId(telegramId);
    }

    async getUserById(id: number): Promise<User | null> {
        return this.userRepo.findById(id);
    }
}
