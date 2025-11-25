import { verifyTelegramWebAppData } from '../auth';
import { Request, Response } from 'express';
import crypto from 'crypto';

describe('Auth Middleware', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let nextFunction: jest.Mock;

    beforeEach(() => {
        mockRequest = {
            headers: {},
        };
        mockResponse = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };
        nextFunction = jest.fn();
    });

    it('should bypass verification in mock mode', () => {
        mockRequest.headers = { 'x-telegram-init-data': 'mock_init_data' };

        verifyTelegramWebAppData(mockRequest as Request, mockResponse as Response, nextFunction);

        expect(nextFunction).toHaveBeenCalled();
        expect((mockRequest as any).user).toEqual({
            id: 12345,
            first_name: 'Mock User',
            username: 'mockuser'
        });
    });

    it('should return 401 if no init data provided', () => {
        verifyTelegramWebAppData(mockRequest as Request, mockResponse as Response, nextFunction);

        expect(mockResponse.status).toHaveBeenCalledWith(401);
        expect(mockResponse.json).toHaveBeenCalledWith({ error: 'No init data provided' });
    });

    it('should verify valid telegram data', () => {
        // Generate valid hash
        const token = 'mock_token'; // Default in auth.ts
        const user = JSON.stringify({ id: 999, first_name: 'Real User' });
        const params = new URLSearchParams();
        params.append('user', user);
        params.append('auth_date', Math.floor(Date.now() / 1000).toString());

        // Sort and sign
        params.sort();
        let dataCheckString = '';
        for (const [key, value] of params.entries()) {
            dataCheckString += `${key}=${value}\n`;
        }
        dataCheckString = dataCheckString.slice(0, -1);

        const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
        const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

        params.append('hash', hash);

        mockRequest.headers = { 'x-telegram-init-data': params.toString() };

        verifyTelegramWebAppData(mockRequest as Request, mockResponse as Response, nextFunction);

        expect(nextFunction).toHaveBeenCalled();
        expect((mockRequest as any).user).toEqual(JSON.parse(user));
    });

    it('should reject invalid hash', () => {
        const params = new URLSearchParams();
        params.append('user', JSON.stringify({ id: 123 }));
        params.append('auth_date', Math.floor(Date.now() / 1000).toString());
        params.append('hash', 'invalid_hash');

        mockRequest.headers = { 'x-telegram-init-data': params.toString() };

        verifyTelegramWebAppData(mockRequest as Request, mockResponse as Response, nextFunction);

        expect(mockResponse.status).toHaveBeenCalledWith(403);
        expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Invalid hash' });
    });

    it('should reject expired data', () => {
        const token = 'mock_token';
        const params = new URLSearchParams();
        params.append('user', JSON.stringify({ id: 123 }));
        // Expired 2 hours ago
        params.append('auth_date', (Math.floor(Date.now() / 1000) - 7200).toString());

        // Sort and sign
        params.sort();
        let dataCheckString = '';
        for (const [key, value] of params.entries()) {
            dataCheckString += `${key}=${value}\n`;
        }
        dataCheckString = dataCheckString.slice(0, -1);

        const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
        const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

        params.append('hash', hash);

        mockRequest.headers = { 'x-telegram-init-data': params.toString() };

        verifyTelegramWebAppData(mockRequest as Request, mockResponse as Response, nextFunction);

        expect(mockResponse.status).toHaveBeenCalledWith(401);
        expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Auth data expired' });
    });
});
