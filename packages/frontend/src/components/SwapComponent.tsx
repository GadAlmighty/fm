import React, { useState } from 'react';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { apiClient, ApiError } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import type { SwapSignatureResponse } from '../types';

interface SwapComponentProps {
    token: string;
}

export const SwapComponent: React.FC<SwapComponentProps> = ({ token }) => {
    const { address, isConnected } = useAccount();
    const { connect } = useConnect();
    const { disconnect } = useDisconnect();
    const { showToast } = useToast();
    const [amount, setAmount] = useState('');
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSwap = async () => {
        if (!isConnected) {
            connect({ connector: injected() });
            return;
        }

        setLoading(true);
        setStatus('Fetching signature...');
        try {
            const { limit, userHash } = await apiClient.get<SwapSignatureResponse>(
                '/swap/signature',
                token
            );

            setStatus(`Signature received! Limit: ${limit}. UserHash: ${userHash.slice(0, 10)}...`);
            showToast('Signature generated successfully!', 'success');

            // Here we would call the contract:
            // await contract.buy(amount, limit, signature, userHash)

            setTimeout(() => setStatus('Swap simulated successfully!'), 1000);
        } catch (e) {
            const errorMessage = e instanceof ApiError ? e.message : 'Failed to get signature';
            setStatus(`Error: ${errorMessage}`);
            showToast(errorMessage, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4 bg-gray-900 rounded-xl border border-gray-800 mt-4">
            <h2 className="text-lg font-bold mb-4 text-white">Swap Tokens</h2>

            <div className="mb-4">
                <label className="block text-sm text-gray-400 mb-1">Amount</label>
                <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full p-2 bg-gray-800 rounded border border-gray-700 text-white focus:outline-none focus:border-blue-500"
                    placeholder="0.0"
                    disabled={loading}
                />
            </div>

            <div className="flex justify-between items-center mb-4">
                <div className="text-sm text-gray-400">
                    {isConnected ? `Connected: ${address?.slice(0, 6)}...${address?.slice(-4)}` : 'Wallet not connected'}
                </div>
                {isConnected && (
                    <button onClick={() => disconnect()} className="text-xs text-red-400 hover:text-red-300">
                        Disconnect
                    </button>
                )}
            </div>

            <button
                onClick={handleSwap}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={loading}
            >
                {loading ? 'Processing...' : isConnected ? 'Swap' : 'Connect Wallet to Swap'}
            </button>

            {status && (
                <div className="mt-4 p-3 bg-gray-800 rounded text-sm text-blue-200">
                    {status}
                </div>
            )}
        </div>
    );
};
