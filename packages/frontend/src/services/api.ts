import { API_BASE_URL } from '../config/constants';

export class ApiError extends Error {
    status?: number;
    data?: any;

    constructor(message: string, status?: number, data?: any) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.data = data;
    }
}

interface RequestOptions extends RequestInit {
    token?: string;
}

class ApiClient {
    private baseUrl: string;

    constructor(baseUrl: string) {
        this.baseUrl = baseUrl;
    }

    private async request<T>(
        endpoint: string,
        options: RequestOptions = {}
    ): Promise<T> {
        const { token, ...fetchOptions } = options;

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(fetchOptions.headers as Record<string, string>),
        };

        // Add Authorization header if token is provided
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            const response = await fetch(`${this.baseUrl}${endpoint}`, {
                ...fetchOptions,
                headers,
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new ApiError(
                    errorData.error || `HTTP error ${response.status}`,
                    response.status,
                    errorData
                );
            }

            return await response.json();
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            throw new ApiError(
                error instanceof Error ? error.message : 'Network error'
            );
        }
    }

    async get<T>(endpoint: string, token?: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'GET', token });
    }

    async post<T>(endpoint: string, token?: string, data?: any): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'POST',
            token,
            body: data ? JSON.stringify(data) : undefined,
        });
    }

    async put<T>(endpoint: string, token: string, data: any): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'PUT',
            token,
            body: JSON.stringify(data),
        });
    }

    async delete<T>(endpoint: string, token: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'DELETE', token });
    }
}

export const apiClient = new ApiClient(API_BASE_URL);
