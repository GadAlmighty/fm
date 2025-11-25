import React, { useEffect, useState } from 'react';
import { apiClient, ApiError } from '../services/api';
import { LoadingScreen } from './LoadingSpinner';
import { ErrorState } from './ErrorState';
import { SwapComponent } from './SwapComponent';
import type { Community, User } from '../types';

interface CommunityDashboardProps {
    communityId: number;
    token: string;
    onBack: () => void;
}

interface CommunityDetails {
    community: Community;
    topUsers: User[];
}

export const CommunityDashboard: React.FC<CommunityDashboardProps> = ({ communityId, token, onBack }) => {
    const [details, setDetails] = useState<CommunityDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchDetails = async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await apiClient.get<CommunityDetails>(`/community/${communityId}`, token);
                setDetails(data);
            } catch (e) {
                const errorMessage = e instanceof ApiError ? e.message : 'Failed to load community details';
                setError(errorMessage);
            } finally {
                setLoading(false);
            }
        };

        fetchDetails();
    }, [communityId, token]);

    if (loading) {
        return <LoadingScreen message="Loading community..." />;
    }

    if (error || !details) {
        return <ErrorState message={error || 'Community not found'} onRetry={onBack} />;
    }

    const { community, topUsers } = details;

    const handleInvite = () => {
        const inviteLink = `https://t.me/share/url?url=https://t.me/MyBot?start=community_${community.id}&text=Join ${community.name}!`;
        window.open(inviteLink, '_blank');
    };

    return (
        <div className="flex flex-col gap-6 pb-20">
            {/* Header */}
            <div className="flex items-center gap-4">
                <button
                    onClick={onBack}
                    className="p-2 rounded-full bg-gray-800 hover:bg-gray-700 text-gray-400 transition-colors"
                >
                    ←
                </button>
                <h1 className="text-2xl font-bold text-white truncate">{community.name}</h1>
            </div>

            {/* Token Info (Mocked) */}
            <div className="p-4 bg-gray-900 rounded-xl border border-gray-800">
                <div className="flex justify-between items-end mb-2">
                    <div>
                        <p className="text-sm text-gray-400">Token Price</p>
                        <p className="text-2xl font-bold text-white">$1.24 <span className="text-sm text-green-400 font-normal">+5.2%</span></p>
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-gray-500">Market Cap</p>
                        <p className="text-sm text-white font-medium">$1.2M</p>
                    </div>
                </div>
                {/* Simple Sparkline Mock */}
                <div className="h-16 flex items-end gap-1">
                    {[40, 60, 45, 70, 65, 85, 80, 95, 90, 100].map((h, i) => (
                        <div
                            key={i}
                            style={{ height: `${h}%` }}
                            className="flex-1 bg-gradient-to-t from-blue-900 to-blue-500 rounded-t-sm opacity-80"
                        />
                    ))}
                </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3">
                <button
                    onClick={handleInvite}
                    className="p-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-colors text-sm"
                >
                    Invite Friends
                </button>
                <button
                    className="p-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium rounded-xl transition-colors text-sm"
                >
                    Leave Group
                </button>
            </div>

            {/* Leaderboard */}
            <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
                <div className="p-4 border-b border-gray-800">
                    <h3 className="font-bold text-white">Top Members</h3>
                </div>
                <div className="divide-y divide-gray-800">
                    {topUsers.length === 0 ? (
                        <div className="p-4 text-center text-gray-500 text-sm">
                            No active members yet.
                        </div>
                    ) : (
                        topUsers.map((user, index) => (
                            <div key={user.id} className="p-3 flex items-center justify-between hover:bg-gray-800/50 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${index === 0 ? 'bg-yellow-500 text-black' :
                                            index === 1 ? 'bg-gray-400 text-black' :
                                                index === 2 ? 'bg-orange-700 text-white' :
                                                    'bg-gray-700 text-gray-400'
                                        }`}>
                                        {index + 1}
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-white">
                                            {user.firstName || user.username || `User ${user.id}`}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {user.username ? `@${user.username}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-bold text-blue-400">{user.score}</p>
                                    <p className="text-xs text-gray-500">REP</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Swap */}
            <SwapComponent token={token} />
        </div>
    );
};
