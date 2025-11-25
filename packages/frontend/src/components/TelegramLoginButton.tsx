import React, { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

interface TelegramLoginButtonProps {
    botUsername: string;
    buttonSize?: 'large' | 'medium' | 'small';
    cornerRadius?: number;
    requestAccess?: boolean;
    usePic?: boolean;
    lang?: string;
}

declare global {
    interface Window {
        TelegramLoginWidget?: {
            dataOnauth: (user: any) => void;
        };
    }
}

export const TelegramLoginButton: React.FC<TelegramLoginButtonProps> = ({
    botUsername,
    buttonSize = 'large',
    cornerRadius,
    requestAccess = true,
    usePic = true,
    lang = 'en',
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const { login } = useAuth();
    const { showToast } = useToast();

    useEffect(() => {
        // Define callback function
        window.TelegramLoginWidget = {
            dataOnauth: async (user: any) => {
                try {
                    console.log('User logged in:', user);
                    await login(user);
                    showToast('Successfully logged in!', 'success');
                } catch (error) {
                    console.error('Login error:', error);
                    showToast('Login failed. Please try again.', 'error');
                }
            },
        };

        // Create script element
        const script = document.createElement('script');
        script.src = 'https://telegram.org/js/telegram-widget.js?22';
        script.setAttribute('data-telegram-login', botUsername);
        script.setAttribute('data-size', buttonSize);
        if (cornerRadius !== undefined) {
            script.setAttribute('data-radius', cornerRadius.toString());
        }
        script.setAttribute('data-request-access', requestAccess ? 'write' : '');
        script.setAttribute('data-userpic', usePic.toString());
        script.setAttribute('data-lang', lang);
        script.setAttribute('data-onauth', 'TelegramLoginWidget.dataOnauth(user)');
        script.async = true;

        // Append script to container
        if (containerRef.current) {
            containerRef.current.appendChild(script);
        }

        return () => {
            // Cleanup
            if (containerRef.current) {
                containerRef.current.innerHTML = '';
            }
        };
    }, [botUsername, buttonSize, cornerRadius, requestAccess, usePic, lang, login, showToast]);

    return <div ref={containerRef} />;
};
