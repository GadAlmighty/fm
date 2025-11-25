import React from 'react';
import { TelegramLoginButton } from './TelegramLoginButton';

const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'FarmersMarketTGBot';

export const AuthScreen: React.FC = () => {
    // Ensure bot username does not contain leading '@'
    const sanitizedBotUsername = BOT_USERNAME.replace(/^@/, '');

    // If bot username is not set, show an informative message
    if (!sanitizedBotUsername) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white p-4">
                <div className="max-w-md text-center">
                    <h2 className="text-2xl font-bold mb-4">Configuration Error</h2>
                    <p className="mb-4">Telegram Bot username is not configured.</p>
                    <p className="mb-4">Please add <code className="bg-gray-800 px-1 py-0.5 rounded">VITE_TELEGRAM_BOT_USERNAME=your_bot_username</code> to your <code className="bg-gray-800 px-1 py-0.5 rounded">.env</code> file and restart the development server.</p>
                </div>
            </div>
        );
    }
    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center p-4">
            <div className="max-w-md w-full">
                {/* Logo/Icon */}
                <div className="text-center mb-8">
                    <div className="inline-block p-4 bg-gradient-to-br from-pink-500 to-violet-500 rounded-full mb-4">
                        <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                    </div>
                    <h1 className="text-4xl font-bold text-white mb-2">
                        Uniswap Community
                    </h1>
                    <p className="text-gray-400">
                        Social trading powered by reactions
                    </p>
                </div>

                {/* Info Card */}
                <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-6 border border-gray-700 mb-6">
                    <h2 className="text-xl font-semibold text-white mb-4">How it works</h2>
                    <div className="space-y-3">
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
                                1
                            </div>
                            <div>
                                <p className="text-white font-medium">Sign in with Telegram</p>
                                <p className="text-sm text-gray-400">Secure authentication via Telegram</p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                                2
                            </div>
                            <div>
                                <p className="text-white font-medium">Join Communities</p>
                                <p className="text-sm text-gray-400">Create or join Telegram groups with the bot</p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-pink-600 rounded-full flex items-center justify-center text-white font-bold">
                                3
                            </div>
                            <div>
                                <p className="text-white font-medium">Earn & Swap</p>
                                <p className="text-sm text-gray-400">Get reactions to earn score and swap tokens</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Login Button */}
                <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-8 border border-gray-700 mb-6">
                    <h3 className="text-lg font-semibold text-white mb-4 text-center">Sign in to continue</h3>
                    <div className="flex justify-center">
                        <TelegramLoginButton
                            botUsername={sanitizedBotUsername}
                            buttonSize="large"
                            cornerRadius={10}
                        />
                    </div>
                </div>

                {/* Info */}
                <div className="bg-blue-900/20 border border-blue-700/50 rounded-xl p-4">
                    <div className="flex gap-3">
                        <svg className="w-6 h-6 text-blue-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div>
                            <p className="text-blue-200 font-medium mb-1">Secure Login</p>
                            <p className="text-blue-300/80 text-sm">
                                We use Telegram's secure authentication. Your data is safe and we never see your password.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-gray-500 text-sm mt-8">
                    Powered by Uniswap v4 • Built with ❤️
                </p>
            </div>
        </div>
    );
};
