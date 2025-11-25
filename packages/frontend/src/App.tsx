import { useState } from 'react';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from './wagmi';
import { CommunityDashboard } from './components/CommunityDashboard';

import { CommunityList } from './components/CommunityList';
import { CreateCommunity } from './components/CreateCommunity';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { LoadingScreen } from './components/LoadingSpinner';

const queryClient = new QueryClient();

const AppContent = () => {
  const { user, token, loading } = useAuth();
  const [view, setView] = useState<'list' | 'create' | 'dashboard'>('list');
  const [selectedCommunityId, setSelectedCommunityId] = useState<number | null>(null);

  // Show loading screen while checking authentication
  if (loading) {
    return <LoadingScreen message="Loading..." />;
  }

  // Show auth screen if not authenticated
  if (!user || !token) {
    return <AuthScreen />;
  }

  return (
    <main className="min-h-screen bg-black text-white p-4 max-w-md mx-auto">
      <header className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-pink-500 to-violet-500 bg-clip-text text-transparent">
          Uniswap Community
        </h1>
        <div className="text-sm text-gray-400">
          Hi, {user.firstName || 'User'}
        </div>
      </header>

      <>
        {view === 'list' && (
          <CommunityList
            token={token}
            onSelectCommunity={(id) => {
              setSelectedCommunityId(id);
              setView('dashboard');
            }}
            onCreateNew={() => setView('create')}
          />
        )}

        {view === 'create' && (
          <CreateCommunity
            token={token}
            onCommunityCreated={() => setView('list')}
            onBack={() => setView('list')}
          />
        )}

        {view === 'dashboard' && selectedCommunityId && (
          <CommunityDashboard
            communityId={selectedCommunityId}
            token={token}
            onBack={() => setView('list')}
          />
        )}
      </>
    </main>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <AppContent />
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </ErrorBoundary>
  );
}
