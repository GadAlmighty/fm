import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SwapComponent } from './SwapComponent';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from '../wagmi';
import { ToastProvider } from '../contexts/ToastContext';

const queryClient = new QueryClient();

const renderSwapComponent = () => {
    return render(
        <WagmiProvider config={config}>
            <QueryClientProvider client={queryClient}>
                <ToastProvider>
                    <SwapComponent token="mock_token" />
                </ToastProvider>
            </QueryClientProvider>
        </WagmiProvider>
    );
};

describe('SwapComponent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should render swap component', () => {
        renderSwapComponent();
        expect(screen.getByText('Swap Tokens')).toBeDefined();
    });

    it('should show "Connect Wallet to Swap" button when not connected', () => {
        renderSwapComponent();
        expect(screen.getByText('Connect Wallet to Swap')).toBeDefined();
    });

    it('should show amount input field', () => {
        renderSwapComponent();
        const input = screen.getByPlaceholderText('0.0');
        expect(input).toBeDefined();
    });
});
