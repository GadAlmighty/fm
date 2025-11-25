// Re-export API types
export type { User, Message, Reaction, Community, SwapSignatureResponse } from './types/api';

// UI-specific types (not from API)
export interface TelegramUser {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    language_code?: string;
}
