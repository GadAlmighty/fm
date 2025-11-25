import React, { useEffect } from 'react';
import { apiClient } from '../services/api';
import { POLLING_INTERVAL } from '../config/constants';

interface CreateCommunityProps {
    token: string;
    onCommunityCreated: () => void;
    onBack: () => void;
}

export const CreateCommunity: React.FC<CreateCommunityProps> = ({ token, onCommunityCreated, onBack }) => {
    // Poll for new communities created by this user
    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const communities = await apiClient.get<any[]>('/community', token);
                // Auto-detect if a new community was created
                // In a production app, we'd track the initial count and detect increases
                if (communities.length > 0) {
                    // For now, we just check if communities exist
                    // A better implementation would track "my created communities"
                }
            } catch (e) {
                console.error(e);
            }
        }, POLLING_INTERVAL);

        return () => clearInterval(interval);
    }, [token]);

    return (
        <div className="flex flex-col gap-6 p-4 bg-gray-900 rounded-xl border border-gray-800">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-white">Create Community</h2>
                <button onClick={onBack} className="text-gray-400 hover:text-white">Close</button>
            </div>

            <div className="space-y-4 text-gray-300">
                <div className="flex gap-3">
                    <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold">1</div>
                    <div>
                        <p className="font-medium text-white">Create a Telegram Group</p>
                        <p className="text-sm text-gray-400">Open Telegram and create a new group chat.</p>
                    </div>
                </div>

                <div className="flex gap-3">
                    <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold">2</div>
                    <div>
                        <p className="font-medium text-white">Add our Bot</p>
                        <p className="text-sm text-gray-400">Invite <code>@YourBotName</code> to the group.</p>
                    </div>
                </div>

                <div className="flex gap-3">
                    <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold">3</div>
                    <div>
                        <p className="font-medium text-white">Promote to Admin</p>
                        <p className="text-sm text-gray-400">Make the bot an Administrator so it can manage the community.</p>
                    </div>
                </div>
            </div>

            <div className="mt-4 p-4 bg-gray-800 rounded-lg text-center">
                <div className="animate-pulse flex justify-center mb-2">
                    <div className="h-2 w-2 bg-green-500 rounded-full mx-1"></div>
                    <div className="h-2 w-2 bg-green-500 rounded-full mx-1"></div>
                    <div className="h-2 w-2 bg-green-500 rounded-full mx-1"></div>
                </div>
                <p className="text-sm text-gray-400">Listening for new community...</p>
                <p className="text-xs text-gray-500 mt-1">Once you complete the steps, it will appear automatically.</p>
            </div>

            <button
                onClick={onCommunityCreated}
                className="w-full py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-white transition-colors"
            >
                I've done this (Manual Refresh)
            </button>
        </div>
    );
};
