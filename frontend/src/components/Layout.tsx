import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Home, Trophy, Users, TrendingUp, Sparkles, Wallet, Gamepad2, Lock, ArrowLeftRight, Cpu, History, Shield } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import toast from 'react-hot-toast';
import UsernameRequiredModal from './UsernameRequiredModal';

interface LayoutProps {
  socket: any;
  isOffline: boolean;
}

const Layout: React.FC<LayoutProps> = ({ }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { hasBlockchainWallet, loading: blockchainLoading } = useBlockchainWallet();
  const userLevel = user?.level || 1;
  
  // Hide navigation on pizza game page
  const isPizzaGame = location.pathname === '/games/pizza';
  
  // Detect wallet section for special navigation
  const isWalletSection = location.pathname.startsWith('/wallet');
  
  // Check if user has imported/connected a blockchain wallet
  const hasImportedWallet = !blockchainLoading && hasBlockchainWallet;

  const handleTabClick = (tab: string) => {
    // Check if this is a blockchain wallet functionality that requires blockchain wallet
    const blockchainWalletTabs = ['wallet-bridge', 'wallet-mining', 'wallet-transactions'];
    if (blockchainWalletTabs.includes(tab)) {
      // If still loading, show loading message
      if (blockchainLoading) {
        toast(
          'Loading blockchain wallet status...',
          { duration: 2000, icon: '⏳' }
        );
        return;
      }
      // If not loading but no blockchain wallet, require creation
      if (!hasImportedWallet) {
        toast(
          'You need to create or import a blockchain wallet first!',
          { duration: 3000, icon: '🔒' }
        );
        navigate('/wallet'); // Redirect to wallet page where they can create/import
        return;
      }
    }
    
    if (tab === 'home') {
      navigate('/');
    } else if (tab.startsWith('wallet-')) {
      const subPath = tab.replace('wallet-', '');
      navigate(`/wallet/${subPath}`);
    } else {
      navigate(`/${tab}`);
    }
  };
  
  const handleLockedTabClick = (requiredLevel: number, feature: string) => {
    if (!user) return;
    
    const levelsToGo = requiredLevel - userLevel;
    toast(
      `You need ${levelsToGo} more level${levelsToGo === 1 ? '' : 's'} to unlock ${feature}!`,
      { duration: 3000, icon: '🔒' }
    );
  };

  // Define all possible tabs with their level requirements in the requested order
  const allTabs = [
    { id: 'home', label: 'Home', icon: Home, path: '/', requiredLevel: 1 },
    { id: 'tasks', label: 'Tasks', icon: Trophy, path: '/tasks', requiredLevel: 1 },
    { id: 'games', label: 'Games', icon: Gamepad2, path: '/games', requiredLevel: 2 },
    { id: 'wallet', label: 'Wallet', icon: Wallet, path: '/wallet', requiredLevel: 7 },
    { id: 'leaderboard', label: 'TOP', icon: TrendingUp, path: '/leaderboard', requiredLevel: 1 },
    { id: 'friends', label: 'Friends', icon: Users, path: '/friends', requiredLevel: 1 },
  ];

  // Wallet-specific navigation (only for logged-in users with blockchain wallet)
  const walletTabs = [
    { id: 'home', label: 'Home', icon: Home, path: '/', requiredLevel: 1 },
    { id: 'wallet', label: 'Wallet', icon: Wallet, path: '/wallet', requiredLevel: 7 },
    { id: 'wallet-bridge', label: 'Bridge', icon: ArrowLeftRight, path: '/wallet/bridge', requiredLevel: 8 },
    { id: 'wallet-mining', label: 'Mining', icon: Cpu, path: '/wallet/mining', requiredLevel: 10 },
    { id: 'validators', label: 'Validators', icon: Shield, path: '/validators', requiredLevel: 12 },
  ];

  const getTabKey = (path: string) => {
    if (path === '/') return 'home';
    if (path.startsWith('/wallet/')) {
      // Handle wallet sub-paths
      const subPath = path.replace('/wallet/', '');
      return `wallet-${subPath}`;
    }
    return path.slice(1);
  };

  // Check if user needs to set username
  const needsUsername = user && (!user.username || user.username === '');
  const usernameDeadline = user?.username_deadline || null;

  return (
    <div className="app-container bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 text-white relative flex flex-col overflow-x-hidden">
      {/* Username Required Modal */}
      {needsUsername && <UsernameRequiredModal user={user} deadline={usernameDeadline} />}
      
      {/* Animated background elements */}
      <div className="fixed top-0 left-0 w-96 h-96 bg-cyan-400/5 rounded-full blur-3xl animate-pulse pointer-events-none"></div>
      <div className="fixed bottom-0 right-0 w-96 h-96 bg-purple-400/5 rounded-full blur-3xl animate-pulse delay-1000 pointer-events-none"></div>
      <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-pink-400/5 rounded-full blur-2xl animate-spin-slow pointer-events-none"></div>
      
      {/* Header ticket counter removed */}
      
      {/* Main content */}
      <div className={`flex-1 ${isPizzaGame ? 'pb-0' : 'pb-24'} pt-2`} style={{ overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'none' }}>
        <Outlet />
      </div>

      {/* Bottom navigation with Lakylife style */}
      {!isPizzaGame && (
        <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-br from-gray-900/95 via-purple-900/30 to-gray-900/95 backdrop-blur-xl border-t border-cyan-500/30 shadow-2xl bottom-navigation">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-purple-500/5 to-cyan-500/5 animate-gradient-shift"></div>
        
        <div className="relative flex justify-around items-center py-4 px-2">
          {/* Show wallet navigation only if in wallet section AND user has imported wallet */}
          {(isWalletSection && hasImportedWallet ? walletTabs : allTabs)
            .filter(tab => {
              // For wallet tabs, show all tabs when in wallet section AND user has imported wallet
              if (isWalletSection && hasImportedWallet) {
                return true;
              }
              // For regular tabs, apply original logic
              // Blockchain wallet is always shown (level requirement handles access)
              return tab.requiredLevel <= userLevel || tab.requiredLevel <= userLevel + 2;
            })
            .map((tab) => {
              const Icon = tab.icon;
              const isActive = getTabKey(location.pathname) === tab.id;
              const isLocked = tab.requiredLevel > userLevel;
              
              // Check if this tab requires blockchain wallet
              const blockchainWalletTabs = ['wallet-bridge', 'wallet-mining', 'wallet-transactions'];
              const requiresBlockchainWallet = blockchainWalletTabs.includes(tab.id);
              const isBlockchainLocked = requiresBlockchainWallet && (!hasImportedWallet || blockchainLoading);
              
              return (
                <button
                  key={tab.id}
                  onClick={() => 
                    isLocked 
                      ? handleLockedTabClick(tab.requiredLevel, tab.label) 
                      : isBlockchainLocked 
                        ? handleTabClick(tab.id) // Will show toast and redirect
                        : handleTabClick(tab.id)
                  }
                  className={`relative flex flex-col items-center space-y-1 p-3 rounded-2xl transition-all duration-300 transform ${
                    isLocked || isBlockchainLocked
                      ? 'text-gray-500 hover:text-gray-400' 
                      : isActive
                        ? 'bg-gradient-to-r from-cyan-600/30 to-purple-600/30 border border-cyan-500/50 text-cyan-400 scale-105 shadow-lg shadow-cyan-500/20'
                        : 'text-gray-400 hover:text-gray-300 hover:scale-105'
                  }`}
                >
                  {isActive && !isLocked && !isBlockchainLocked && (
                    <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/20 to-purple-500/20 rounded-2xl blur-xl animate-pulse"></div>
                  )}
                  <div className="relative">
                    <Icon className={`w-5 h-5 ${isLocked || isBlockchainLocked ? 'opacity-70' : isActive ? 'animate-bounce' : ''}`} />
                    {isActive && !isLocked && !isBlockchainLocked && (
                      <Sparkles className="absolute -top-1 -right-1 w-3 h-3 text-yellow-400 animate-pulse" />
                    )}
                    {(isLocked || isBlockchainLocked) && (
                      <Lock className="absolute -top-1 -right-1 w-3 h-3 text-yellow-500" />
                    )}
                  </div>
                  {isLocked ? (
                    <div className="flex items-center space-x-1">
                      <span className="text-xs font-medium">{tab.label}</span>
                      <span className="text-xs font-bold text-yellow-500">L{tab.requiredLevel}</span>
                    </div>
                  ) : isBlockchainLocked ? (
                    <div className="flex items-center space-x-1">
                      <span className="text-xs font-medium">{tab.label}</span>
                      <span className="text-xs font-bold text-blue-500">🔐</span>
                    </div>
                  ) : (
                    <span className={`text-xs font-medium ${isActive ? 'bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent' : ''}`}>
                      {tab.label}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
      )}
    </div>
  );
};

export default Layout;