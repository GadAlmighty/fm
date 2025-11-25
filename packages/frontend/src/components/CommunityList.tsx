import React, { useEffect, useState } from 'react';
import { apiClient, ApiError } from '../services/api';
import { LoadingScreen } from './LoadingSpinner';
import { ErrorState } from './ErrorState';
import type { Community } from '../types';

interface CommunityListProps {
    token: string;
    onSelectCommunity: (id: number) => void;
    onCreateNew: () => void;
}

export const CommunityList: React.FC<CommunityListProps> = ({ token, onSelectCommunity, onCreateNew }) => {
    const [communities, setCommunities] = useState<Community[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchCommunities = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await apiClient.get<Community[]>('/community', token);
            setCommunities(data);
        } catch (e) {
            const errorMessage = e instanceof ApiError ? e.message : 'Failed to load communities';
            setError(errorMessage);
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCommunities();
    }, [token]);

    if (loading) {
        return <LoadingScreen message="Loading communities..." />;
    }

    if (error) {
        return <ErrorState message={error} onRetry={fetchCommunities} />;
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-white">Communities</h2>
                <button
                    onClick={fetchCommunities}
                    className="text-sm text-blue-400 hover:text-blue-300"
                >
                    Refresh
                </button>
            </div>

            {communities.length === 0 ? (
                <div className="text-center text-gray-500 py-8 bg-gray-900 rounded-xl border border-gray-800">
                    <p>No communities found.</p>
                    <p className="text-sm mt-2">Be the first to create one!</p>
                </div>
            ) : (
                <div className="grid gap-3">
                    {communities.map((c) => (
                        <div
                            key={c.id}
                            onClick={() => onSelectCommunity(c.id)}
                            className="p-4 bg-gray-900 hover:bg-gray-800 border border-gray-800 rounded-xl cursor-pointer transition-colors flex justify-between items-center group"
                        >
                            <div>
                                <h3 className="font-bold text-white group-hover:text-blue-400 transition-colors">{c.name}</h3>
                                <p className="text-xs text-gray-500">ID: {c.telegramChatId}</p>
                            </div>
                            <div className="text-gray-600 group-hover:text-gray-300">
                                →
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <button
                onClick={onCreateNew}
                className="mt-4 w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-900/20"
            >
                + Create New Community
            </button>
        </div>
    );
};
