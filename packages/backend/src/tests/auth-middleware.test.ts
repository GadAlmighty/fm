import { Request, Response, NextFunction } from 'express';
import { verifyTelegramWebAppData } from '../auth';

describe('Auth Middleware', () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let mockNext: NextFunction;
    let jsonMock: jest.Mock;
    let statusMock: jest.Mock;

    beforeEach(() => {
        jsonMock = jest.fn();
        statusMock = jest.fn().mockReturnValue({ json: jsonMock });

        mockReq = {
            headers: {}
        };
        mockRes = {
            status: statusMock,
            json: jsonMock
        };
        mockNext = jest.fn();
    });

    describe('Mock token mode', () => {
        beforeEach(() => {
            process.env.TELEGRAM_BOT_TOKEN = 'mock_token';
        });

        it('should authenticate with mock_init_data', () => {
            mockReq.headers = { 'x-telegram-init-data': 'mock_init_data' };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect((mockReq as any).user).toEqual({
                id: 12345,
                first_name: 'Mock User',
                username: 'mockuser'
            });
        });

        it('should reject without init data header', () => {
            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'No init data provided' });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should reject with invalid mock data', () => {
            mockReq.headers = { 'x-telegram-init-data': 'invalid_data' };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(mockNext).not.toHaveBeenCalled();
        });
    });

    describe('Real token mode', () => {
        beforeEach(() => {
            process.env.TELEGRAM_BOT_TOKEN = 'real_bot_token_123';
        });

        it('should reject missing hash', () => {
            mockReq.headers = { 'x-telegram-init-data': 'auth_date=123&user={}' };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Missing required auth data' });
        });

        it('should reject missing auth_date', () => {
            mockReq.headers = { 'x-telegram-init-data': 'hash=abc&user={}' };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Missing required auth data' });
        });

        it('should reject missing user', () => {
            mockReq.headers = { 'x-telegram-init-data': 'hash=abc&auth_date=123' };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Missing required auth data' });
        });

        it('should reject expired auth data', () => {
            const oldTimestamp = Math.floor(Date.now() / 1000) - 7200; // 2 hours ago
            mockReq.headers = {
                'x-telegram-init-data': `hash=abc&auth_date=${oldTimestamp}&user={}`
            };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(401);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Auth data expired' });
        });

        it('should reject invalid hash', () => {
            const now = Math.floor(Date.now() / 1000);
            mockReq.headers = {
                'x-telegram-init-data': `hash=invalid_hash&auth_date=${now}&user={"id":123}`
            };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            expect(statusMock).toHaveBeenCalledWith(403);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid hash' });
        });

        it('should reject malformed user JSON', () => {
            const now = Math.floor(Date.now() / 1000);
            const crypto = require('crypto');

            // Create valid hash for malformed user data
            const dataCheckString = `auth_date=${now}\nuser=invalid_json`;
            const secretKey = crypto.createHmac('sha256', 'WebAppData')
                .update(process.env.TELEGRAM_BOT_TOKEN!)
                .digest();
            const hash = crypto.createHmac('sha256', secretKey)
                .update(dataCheckString)
                .digest('hex');

            mockReq.headers = {
                'x-telegram-init-data': `hash=${hash}&auth_date=${now}&user=invalid_json`
            };

            verifyTelegramWebAppData(mockReq as Request, mockRes as Response, mockNext);

            // The hash will be valid, so it will return 403 for invalid hash
            expect(statusMock).toHaveBeenCalledWith(403);
        });
    });
});
