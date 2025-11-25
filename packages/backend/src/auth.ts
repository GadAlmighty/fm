import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || 'mock_token';

export const verifyTelegramWebAppData = (req: Request, res: Response, next: NextFunction) => {
    // For local development with mock token, skip verification if header is "mock_init_data"
    const initData = req.headers['x-telegram-init-data'] as string;

    if (!initData) {
        return res.status(401).json({ error: 'No init data provided' });
    }

    if (TELEGRAM_BOT_TOKEN === 'mock_token' && initData === 'mock_init_data') {
        (req as any).user = { id: 12345, first_name: 'Mock User', username: 'mockuser' };
        return next();
    }

    // Real verification logic
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    const authDate = urlParams.get('auth_date');
    const userString = urlParams.get('user');

    if (!hash || !authDate || !userString) {
        return res.status(401).json({ error: 'Missing required auth data' });
    }

    // Validate timestamp (1 hour expiry)
    const now = Math.floor(Date.now() / 1000);
    const authTimestamp = parseInt(authDate, 10);
    if (isNaN(authTimestamp) || (now - authTimestamp) > 3600) {
        return res.status(401).json({ error: 'Auth data expired' });
    }

    urlParams.delete('hash');
    urlParams.sort();

    let dataCheckString = '';
    for (const [key, value] of urlParams.entries()) {
        dataCheckString += `${key}=${value}\n`;
    }
    dataCheckString = dataCheckString.slice(0, -1);

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(TELEGRAM_BOT_TOKEN).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    if (calculatedHash === hash) {
        try {
            (req as any).user = JSON.parse(userString);
            next();
        } catch (e) {
            res.status(400).json({ error: 'Invalid user data format' });
        }
    } else {
        res.status(403).json({ error: 'Invalid hash' });
    }
};
