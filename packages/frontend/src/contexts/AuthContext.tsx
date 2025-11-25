import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { apiClient } from '../services/api';

interface User {
    id: number;
    telegramId: string;
    username: string | null;
    firstName: string | null;
    score: number;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    loading: boolean;
    login: (authData: any, authType?: 'widget' | 'webapp') => Promise<void>;
    logout: () => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    // Load token from localStorage on mount
    useEffect(() => {
        const storedToken = localStorage.getItem('auth_token');
        if (storedToken) {
            setToken(storedToken);
            fetchCurrentUser(storedToken);
        } else {
            setLoading(false);
        }
    }, []);

    const fetchCurrentUser = async (authToken: string) => {
        try {
            const userData = await apiClient.get<User>('/auth/me', authToken);
            setUser(userData);
        } catch (error) {
            console.error('Failed to fetch user:', error);
            // Token is invalid, clear it
            localStorage.removeItem('auth_token');
            setToken(null);
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    const login = useCallback(async (authData: any, authType: 'widget' | 'webapp' = 'widget') => {
        try {
            setLoading(true);
            const response = await apiClient.post<{ token: string; user: User }>(
                '/auth/telegram',
                undefined, // no token needed for login
                {
                    ...authData,
                    authType
                }
            );

            const { token: newToken, user: newUser } = response;

            // Store token
            localStorage.setItem('auth_token', newToken);
            setToken(newToken);
            setUser(newUser);
        } catch (error) {
            console.error('Login failed:', error);
            throw error;
        } finally {
            setLoading(false);
        }
    }, []);

    // Auto-login for Mini Apps
    useEffect(() => {
        const initData = window.Telegram?.WebApp?.initData;
        if (initData && !token) {
            login({ initData }, 'webapp').catch(console.error);
        }
    }, [login, token]);

    const logout = useCallback(() => {
        localStorage.removeItem('auth_token');
        setToken(null);
        setUser(null);

        // Call logout endpoint (optional, for server-side cleanup)
        if (token) {
            apiClient.post('/auth/logout', token).catch(console.error);
        }
    }, [token]);

    const refreshUser = useCallback(async () => {
        if (token) {
            await fetchCurrentUser(token);
        }
    }, [token]);

    return (
        <AuthContext.Provider value={{ user, token, loading, login, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};
