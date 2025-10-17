import React, { useState, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { TonConnectUIProvider } from '@tonconnect/ui-react';
import { initAnalytics } from './utils/analytics';
import { initConsoleProtection } from './utils/consoleProtection';

import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import { StakePage } from './pages/StakePage';
import { TasksPage } from './pages/TasksPage';
import { FriendsPage } from './pages/FriendsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { PizzaGamePage } from './pages/PizzaGamePage';
import { ComingSoonGame } from './pages/ComingSoonGame';
import { LoginRedirectPage } from './pages/LoginRedirectPage';
import TokensPage from './pages/TokensPage';
import MiningPage from './pages/MiningPage';
import ValidatorPage from './pages/ValidatorPage';
import TelegramLogin from './components/TelegramLogin';
import Welcome from './components/Welcome';

// Wrapper pages with level restrictions
import WalletPageWrapper from './pages/WalletPageWrapper';
import { GamesPageWrapper } from './pages/GamesPageWrapper';
import { ShopPageWrapper } from './pages/ShopPageWrapper';

// Wallet sub-pages
import WalletBridgePage from './pages/WalletBridgePage';
import WalletMiningPage from './pages/WalletMiningPage';
import WalletTransactionsPage from './pages/WalletTransactionsPage';


import { AuthProvider } from './hooks/useAuth';
import PlatformRestriction from './components/PlatformRestriction';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes  
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected route wrapper
import { ProtectedRoute } from './components/ProtectedRoute';

// App layout wrapper with AuthProvider
const AppLayout = () => {
  return (
    <ProtectedRoute>
      <Layout socket={null} isOffline={false} />
    </ProtectedRoute>
  );
};

const router = createBrowserRouter([
  {
    path: '/login',
    element: <TelegramLogin />,
  },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'tasks', element: <TasksPage /> },
      { path: 'friends', element: <FriendsPage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'stake', element: <StakePage /> },
      { path: 'games', element: <GamesPageWrapper /> },
      { path: 'games/pizza', element: <PizzaGamePage /> },
      { path: 'games/farming', element: <ComingSoonGame /> },
      { path: 'games/mining', element: <ComingSoonGame /> },
      { path: 'games/:gameType', element: <ComingSoonGame /> },
      { path: 'wallet', element: <WalletPageWrapper /> },
      { path: 'wallet/bridge', element: <WalletBridgePage /> },
      { path: 'wallet/mining', element: <WalletMiningPage /> },
      { path: 'wallet/transactions', element: <WalletTransactionsPage /> },
      { path: 'tokens', element: <TokensPage /> },
      { path: 'mining', element: <MiningPage /> },
      { path: 'validators', element: <ValidatorPage /> },
      { path: 'shop', element: <ShopPageWrapper /> },
    ],
  },
], {
  future: {
    v7_relativeSplatPath: true,
  },
});

// Global error handler for TON Connect SDK errors
function isTonConnectSdkError(error: Error | string) {
  const tonConnectError = 'TON_CONNECT_SDK';
  if (typeof error === 'string') {
    return error.includes(tonConnectError);
  }
  return error.message?.includes(tonConnectError);
}

// Add global error handler to prevent TON Connect SDK errors from breaking the app
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', function (rejection) {
    if (isTonConnectSdkError(rejection.reason)) {
      console.log('[TON Connect] Ignoring SDK error:', rejection.reason);
      rejection.preventDefault();
      return;
    }
  });
}

function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  
  // Initialize analytics and console protection
  useEffect(() => {
    initAnalytics();
    initConsoleProtection();
  }, []);
  
  // Initialize Telegram Web App
  useEffect(() => {
    // Expand to fullscreen immediately
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      
      // Expand to fullscreen
      tg.expand();
      
      // Enable closing confirmation
      tg.enableClosingConfirmation();
      
      // Set viewport height to stable
      tg.setHeaderColor('#1a1a1a');
      tg.setBackgroundColor('#0a0a0a');
      
      // Disable vertical swipes to prevent app closing
      tg.disableVerticalSwipes();
      
      // Ready
      tg.ready();
    }
  }, []);
  
  // Check if we should show welcome screen (only on first visit)
  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('pizzapenny_welcome_seen');
    if (hasSeenWelcome) {
      setShowWelcome(false);
    }
  }, []);

  const handleWelcomeComplete = () => {
    localStorage.setItem('pizzapenny_welcome_seen', 'true');
    setShowWelcome(false);
  };

  // Show welcome screen if it's first visit
  if (showWelcome) {
    return <Welcome onComplete={handleWelcomeComplete} />;
  }

  return (
    <PlatformRestriction>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TonConnectUIProvider 
            manifestUrl="https://mini.pizzapenny.com/tonconnect-manifest-new.json"
            walletsListConfiguration={{
              includeWallets: [
                {
                  appName: "tonkeeper",
                  name: "Tonkeeper",
                  imageUrl: "https://tonkeeper.com/assets/tonconnect-icon.png",
                  aboutUrl: "https://tonkeeper.com",
                  universalLink: "https://app.tonkeeper.com/ton-connect",
                  bridgeUrl: "https://bridge.tonapi.io/bridge",
                  platforms: ["ios", "android", "chrome", "firefox"]
                },
                {
                  appName: "mytonwallet",
                  name: "MyTonWallet", 
                  imageUrl: "https://static.mytonwallet.io/icon-256.png",
                  aboutUrl: "https://mytonwallet.io",
                  universalLink: "https://connect.mytonwallet.org",
                  bridgeUrl: "https://tonconnectbridge.mytonwallet.org/bridge",
                  platforms: ["ios", "android", "chrome", "firefox", "safari"]
                },
                {
                  appName: "openmask",
                  name: "OpenMask",
                  imageUrl: "https://www.openmask.app/logo.png",
                  aboutUrl: "https://www.openmask.app/",
                  universalLink: "https://opentonmask.com/connect",
                  bridgeUrl: "https://opentonmask.com/bridge",
                  platforms: ["chrome", "firefox"]
                }
              ]
            }}
            restoreConnection={true}
            actionsConfiguration={{
              twaReturnUrl: 'https://t.me/pizzapenybot'
            }}
          >
            <RouterProvider router={router} />
            <Toaster 
              position="top-center" 
              toastOptions={{
                className: 'toast-container'
              }}
            />
          </TonConnectUIProvider>
        </AuthProvider>
      </QueryClientProvider>
    </PlatformRestriction>
  );
}

export default App;