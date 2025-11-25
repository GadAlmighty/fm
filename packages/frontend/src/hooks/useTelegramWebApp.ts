import { useEffect, useState } from 'react';
import type { TelegramUser } from '../types';

declare global {
    interface Window {
        Telegram: {
            WebApp: {
                ready: () => void;
                close: () => void;
                expand: () => void;
                initData: string;
                initDataUnsafe: {
                    user?: TelegramUser;
                };
            };
        };
    }
}

export const useTelegramWebApp = () => {
    const [user, setUser] = useState<TelegramUser | null>(null);
    const [initData, setInitData] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [isInTelegram, setIsInTelegram] = useState(false);

    const initialize = () => {
        setLoading(true);

        if (window.Telegram?.WebApp) {
            const tg = window.Telegram.WebApp;
            tg.ready();
            tg.expand();

            setInitData(tg.initData);
            setUser(tg.initDataUnsafe?.user || null);
            setIsInTelegram(true);
        } else {
            // Check if we're in development mode
            const isDev = import.meta.env.DEV;

            if (isDev) {
                // Fallback for local dev (outside TG)
                console.log('Telegram WebApp not found, using mock data for development');
                setInitData('mock_init_data');
                setUser({ id: 12345, first_name: 'Mock User', username: 'mockuser' });
                setIsInTelegram(false);
            } else {
                // Production: no Telegram = no access
                console.warn('Telegram WebApp not found');
                setIsInTelegram(false);
            }
        }

        setLoading(false);
    };

    useEffect(() => {
        // Small delay to ensure Telegram WebApp is loaded
        const timer = setTimeout(initialize, 100);
        return () => clearTimeout(timer);
    }, []);

    return { user, initData, loading, isInTelegram, retry: initialize };
};
