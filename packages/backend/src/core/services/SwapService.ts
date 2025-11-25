import { IUserRepository } from '../domain/repositories';
import { ethers } from 'ethers';

export interface SwapSignature {
    limit: number;
    signature: string;
    userHash: string;
}

export class SwapService {
    private wallet: ethers.Wallet;

    constructor(
        private userRepo: IUserRepository,
        privateKey: string
    ) {
        this.wallet = new ethers.Wallet(privateKey);
    }

    async generateSignature(userId: number): Promise<SwapSignature> {
        const user = await this.userRepo.findById(userId);
        if (!user) throw new Error('User not found');

        // Limit = Score * 100 tokens
        const limit = Math.max(0, user.score) * 100;

        // Generate User Hash (keccak256 of telegramId)
        const userHash = ethers.keccak256(ethers.toUtf8Bytes(user.telegramId));

        // Sign: hash(userHash, limit)
        const hash = ethers.solidityPackedKeccak256(['bytes32', 'uint256'], [userHash, limit]);
        const messageHash = ethers.getBytes(hash);
        const signature = await this.wallet.signMessage(messageHash);

        return { limit, signature, userHash };
    }
}
