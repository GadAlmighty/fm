import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

interface TelegramAuthData {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    auth_date: number;
    hash: string;
}

/**
 * Verify Telegram Login Widget data
 * https://core.telegram.org/widgets/login#checking-authorization
 */
/**
 * Verify Telegram authentication data based on strategy
 */
export function verifyAuthStrategy(strategy: 'widget' | 'webapp', data: any): boolean {
    if (strategy === 'widget') {
        return verifyWidgetAuth(data);
    } else if (strategy === 'webapp') {
        return verifyWebAppAuth(data);
    }
    return false;
}

/**
 * Verify Telegram Login Widget data
 * https://core.telegram.org/widgets/login#checking-authorization
 */
function verifyWidgetAuth(data: TelegramAuthData): boolean {
    const { hash, ...userData } = data;

    // Create data-check-string
    const dataCheckString = Object.keys(userData)
        .sort()
        .map(key => `${key}=${userData[key as keyof typeof userData]}`)
        .join('\n');

    // Create secret key (SHA256 of bot token)
    const secretKey = crypto
        .createHash('sha256')
        .update(TELEGRAM_BOT_TOKEN)
        .digest();

    // Calculate hash
    const calculatedHash = crypto
        .createHmac('sha256', secretKey)
        .update(dataCheckString)
        .digest('hex');

    // Verify hash matches
    if (calculatedHash !== hash) {
        return false;
    }

    // Check auth_date is not too old (24 hours)
    const authDate = userData.auth_date;
    const currentTime = Math.floor(Date.now() / 1000);
    if (currentTime - authDate > 86400) {
        return false;
    }

    return true;
}

/**
 * Verify Telegram Mini App initData
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
function verifyWebAppAuth(initData: string): boolean {
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');

    if (!hash) return false;

    urlParams.delete('hash');
    urlParams.sort();

    let dataCheckString = '';
    for (const [key, value] of urlParams.entries()) {
        dataCheckString += `${key}=${value}\n`;
    }
    dataCheckString = dataCheckString.slice(0, -1);

    // Secret key is HMAC-SHA256 of bot token with constant "WebAppData"
    const secretKey = crypto
        .createHmac('sha256', 'WebAppData')
        .update(TELEGRAM_BOT_TOKEN)
        .digest();

    const calculatedHash = crypto
        .createHmac('sha256', secretKey)
        .update(dataCheckString)
        .digest('hex');

    if (calculatedHash !== hash) return false;

    // Check auth_date
    const authDate = parseInt(urlParams.get('auth_date') || '0', 10);
    const currentTime = Math.floor(Date.now() / 1000);
    if (currentTime - authDate > 86400) return false;

    return true;
}

/**
 * Generate JWT token for authenticated user
 */
export function generateToken(userId: number): string {
    return jwt.sign(
        { userId },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

/**
 * Verify JWT token and extract user ID
 */
export function verifyToken(token: string): { userId: number } | null {
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
        return decoded;
    } catch (error) {
        return null;
    }
}

/**
 * Middleware to authenticate requests using JWT
 */
export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
    // Get token from Authorization header or cookie
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
        ? authHeader.substring(7)
        : req.cookies?.token;

    if (!token) {
        return res.status(401).json({ error: 'No authentication token provided' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // Attach user ID to request
    (req as any).userId = decoded.userId;
    next();
}
