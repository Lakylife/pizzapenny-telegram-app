
// /var/www/pizzapenny.com/new_app/frontend/src/pages/HomePage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, Gift, Play, Pause, Send, Zap, Crown, 
  Flame, BarChart3, Wallet, Coins,
  Info, Award, Target, User, ShoppingBag 
} from 'lucide-react';
import { TonConnectButton, useTonWallet, useTonAddress, useIsConnectionRestored } from '@tonconnect/ui-react';
import { SlideUpModal } from '../components/modals/SlideUpModal';
import { WalletConnectModal } from '../components/WalletConnectModal';
import { SendTokensModal } from '../components/SendTokensModal';
import LevelProgressWidget from '../components/LevelProgressWidget';
import { SwipeableNotification } from '../components/SwipeableNotification';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { useOfflineDetection } from '../hooks/useOfflineDetection';
import { useWalletReward } from '../hooks/useWalletReward';
import { useSocket } from '../hooks/useSocket';
import { useAnalytics } from '../hooks/useAnalytics';
import { api } from '../utils/api';
import toast from 'react-hot-toast';
import { formatTokenAmount } from '../utils/numberFormat';

// Interface for farming status response
interface FarmingStatus {
  isActive: boolean;
  claimableTokens: number;
  remainingTime: number;
  accumulatedTokens: number;
}

// Interface for claim response
interface ClaimResponse {
  success: boolean;
  data: {
    tokens_claimed: number;
    experience_gained: number;
    new_total_tokens: number;
    new_experience: number;
    new_level: number;
  };
}

// Interface for daily stats
interface StatsData {
  tokensEarned: number;
  tasksCompleted: number;
  xpEarned: number;
  percentageChanges: {
    tokens: number;
    tasks: number;
    xp: number;
  };
  farmingTokens: number;
  taskTokens: number;
  gameTokens: number;
}

// Interface for staking plan
interface StakingPlan {
  id: number;
  name: string;
  duration: number;
  apy: number;
  minAmount: number;
}

// Interface for active stake
interface ActiveStake {
  id: number;
  amount: number;
  period: string;
  apy: number;
  timeLeft: number;
  rewards: number;
}

// Interface for staking stats
interface StakingStats {
  plans: StakingPlan[];
  totalStaked: number;
  activeStakers: number;
  averageApy: number;
}

// CSS for animations
const styles = `
  .animate-spin {
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }
`;

// Inject styles only once
if (!document.getElementById('home-page-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'home-page-styles';
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
}

const HomePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { notifications, unreadCount, deleteNotification, cleanMessage, markAllAsRead } = useNotifications();
  const { isOffline } = useOfflineDetection();
  const socket = useSocket();
  const navigate = useNavigate();
  const { trackEvent, events } = useAnalytics();
  
  // Use official TON Connect hooks
  const wallet = useTonWallet();
  const address = useTonAddress();
  const connectionRestored = useIsConnectionRestored();
  const connected = !!wallet;
  
  const [showModal, setShowModal] = useState<string | null>(null);
  const [farmingTime, setFarmingTime] = useState(0);
  const [claimableTokens, setClaimableTokens] = useState(0);
  const [accumulatedTokens, setAccumulatedTokens] = useState(0);
  const [stakingAmount, setStakingAmount] = useState<number | string>(0);
  const [selectedPlan, setSelectedPlan] = useState<StakingPlan | null>(null);
  const queryClient = useQueryClient();
  
  // Debug TON Connect state
  useEffect(() => {
    console.log('[HomePage] TON Connect state:', {
      connected,
      wallet,
      address,
      connectionRestored
    });
  }, [connected, wallet, address, connectionRestored]);
  
  // Track page view
  useEffect(() => {
    trackEvent(events.PAGE_VIEW, { page: 'home', userId: user?.telegram_id });
  }, [trackEvent, events, user]);
  
  // Track wallet connection
  useEffect(() => {
    if (connected && wallet) {
      trackEvent();
    }
  }, [connected, wallet, trackEvent, user]);
  
  // Listen for TON Connect connection completion
  useEffect(() => {
    const handleConnectionCompleted = () => {
      console.log('[HomePage] TON Connect connection completed, refreshing...');
      // Force re-render
      queryClient.invalidateQueries();
      refreshUser();
    };
    
    window.addEventListener('ton-connect-ui-connection-completed', handleConnectionCompleted);
    
    // Wait for connection to be restored before checking
    if (!connectionRestored) {
      console.log('[HomePage] Waiting for connection restoration...');
      return;
    }
    
    return () => {
      window.removeEventListener('ton-connect-ui-connection-completed', handleConnectionCompleted);
    };
  }, [queryClient, refreshUser, connectionRestored]);

  // Wallet reward hook
  const { 
    walletStatus, 
    isLoading: isWalletLoading,
    connectWallet, 
    isConnecting,
    showConnectModal,
    setShowConnectModal
  } = useWalletReward();

  // Debug user data
  useEffect(() => {
    if (user) {
      console.log('[HomePage] User data:', {
        username: user.username,
        referral_code: user.referral_code,
        tokens: user.tokens,
        level: user.level,
        is_premium: user.is_premium,
      });
    }
  }, [user]);

  // Fetch farming status
  const { data: farmingStatus, refetch: refetchFarming } = useQuery({
    queryKey: ['farming-status'],
    queryFn: async (): Promise<FarmingStatus> => {
      console.log('[FARMING STATUS] Fetching...');
      const response = await api.get('/farming/status');
      console.log('[FARMING STATUS] Response:', response.data);
      return response.data;
    },
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Update refetch interval for active farming
  useEffect(() => {
    if (farmingStatus?.isActive) {
      const interval = setInterval(() => {
        refetchFarming();
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [farmingStatus?.isActive, refetchFarming]);

  // Fetch daily stats
  const { data: dailyStats } = useQuery<{ data: StatsData }>({
    queryKey: ['daily-stats'],
    queryFn: async () => {
      const response = await api.get('/stats/daily');
      return response.data;
    },
    enabled: !!user,
  });

  // Listen for real-time daily stats updates
  useEffect(() => {
    if (!socket || !user) return;

    const handleStatsUpdate = (data: any) => {
      console.log('[HomePage] Received daily stats update:', data);
      // Invalidate the query to refetch the latest stats
      queryClient.invalidateQueries({ queryKey: ['daily-stats'] });
    };

    socket.on('daily-stats-update', handleStatsUpdate);

    return () => {
      socket.off('daily-stats-update', handleStatsUpdate);
    };
  }, [socket, user, queryClient]);

  // Fetch staking stats
  const { data: _stakingStats } = useQuery<StakingStats>({
    queryKey: ['staking-stats'],
    queryFn: async () => {
      const response = await api.get('/staking/stats');
      return response.data;
    },
    enabled: !!user,
  });

  // Fetch user's active stakes
  const { data: activeStakes = [], isLoading: stakesLoading, error: stakesError } = useQuery<ActiveStake[]>({
    queryKey: ['my-stakes'],
    queryFn: async () => {
      try {
        const response = await api.get('/staking/my-stakes');
        return Array.isArray(response.data) ? response.data : [];
      } catch (error) {
        console.error('Error fetching active stakes:', error);
        return [];
      }
    },
    enabled: !!user,
  });

  // Start farming mutation
  const startFarmingMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/farming/start');
      return response.data;
    },
    onSuccess: (data) => {
      trackEvent(events.FARMING_STARTED, { userId: user?.telegram_id });
      toast.success(data.data.message || 'Farming started!');
      refetchFarming();
    },
    onError: (error: any) => {
      console.error('[START FARMING ERROR]', error);
      toast.error(error.response?.data?.message || 'Failed to start farming');
    },
  });

  // Stop farming mutation
  const stopFarmingMutation = useMutation({
    mutationFn: async () => {
      console.log('[STOP FARMING] Initiating...');
      const response = await api.post('/farming/stop');
      return response.data;
    },
    onSuccess: (data) => {
      console.log('[STOP FARMING] Success:', data);
      trackEvent(events.FARMING_STOPPED, { 
        userId: user?.telegram_id,
        tokensEarned: data.data.tokens_earned 
      });
      toast.success(`Stopped farming! Earned ${data.data.tokens_earned} tokens (was ${accumulatedTokens} accumulated)`, {
        duration: 5000,
      });
      refetchFarming();
      setClaimableTokens((prev) => prev + data.data.tokens_earned);
      setAccumulatedTokens(0);
    },
    onError: (error: any) => {
      console.error('[STOP FARMING ERROR]', error);
      toast.error(error.response?.data?.message || 'Failed to stop farming');
    },
  });

  // Claim farming rewards mutation
  const claimFarmingMutation = useMutation({
    mutationFn: async (): Promise<ClaimResponse> => {
      console.log('[CLAIM FARMING] Initiating, claimableTokens:', claimableTokens);
      const toastId = toast.loading('Processing your claim...', {
        position: 'top-center',
      });

      try {
        const response = await api.post('/farming/claim', {}, { timeout: 30000 });
        console.log('[CLAIM FARMING] Response:', response.data);
        toast.dismiss(toastId);
        return response.data as ClaimResponse;
      } catch (error) {
        console.error('[CLAIM FARMING ERROR]', error);
        toast.dismiss(toastId);
        throw error;
      }
    },
    onMutate: async () => {
      console.log('[CLAIM FARMING] Mutating state');
      await queryClient.cancelQueries({ queryKey: ['farming-status'] });
      const previousFarmingStatus = queryClient.getQueryData(['farming-status']);
      queryClient.setQueryData(['farming-status'], (old: any) => ({
        ...old,
        isActive: false,
        claimableTokens: 0,
        remainingTime: 0,
        accumulatedTokens: 0,
      }));
      return { previousFarmingStatus };
    },
    onSuccess: (data) => {
      console.log('[CLAIM FARMING] Success:', data);
      trackEvent(events.TOKEN_TRANSFER, {
        userId: user?.telegram_id,
        type: 'farming_claim',
        amount: data.data.tokens_claimed,
        experienceGained: data.data.experience_gained
      });
      const tokensClaimedAmount = data.data.tokens_claimed || 0;
      toast.success(`🎉 Successfully claimed ${formatTokenAmount(tokensClaimedAmount)} PZPNY tokens!`, {
        duration: 4000,
        position: 'top-center',
      });
      refetchFarming();
      setClaimableTokens(0);
      setAccumulatedTokens(0);
      refreshUser();
    },
    onError: (error: any, _variables, context) => {
      console.error('[CLAIM FARMING] Error:', error);
      queryClient.setQueryData(['farming-status'], context?.previousFarmingStatus);
      toast.error(error.response?.data?.message || 'Failed to claim rewards');
    },
    onSettled: () => {
      setShowModal(null);
    },
    retry: 2,
  });

  // Create stake mutation
  const createStakeMutation = useMutation({
    mutationFn: async ({ planId, amount }: { planId: number; amount: number }) => {
      const response = await api.post('/staking/create', { planId, amount });
      return response.data;
    },
    onSuccess: () => {
      trackEvent(events.STAKING_STARTED, {
        userId: user?.telegram_id,
        amount: Number(stakingAmount),
        planId: selectedPlan?.id,
        duration: selectedPlan?.duration
      });
      toast.success('Staking successful!');
      setShowModal(null);
      setStakingAmount(0);
      setSelectedPlan(null);
    },
    onError: (error: any) => {
      console.error('[STAKING ERROR]', error);
      const errorMessage = error.response?.data?.message || 'Failed to create stake';
      
      // Refresh user data when there's a balance error
      if (errorMessage.includes('balance') || errorMessage.includes('insufficient')) {
        refreshUser();
      }
      
      toast.error(errorMessage, {
        duration: 5000,
        position: 'top-center',
      });
    },
  });

  // Update farming state
  useEffect(() => {
    if (farmingStatus) {
      setFarmingTime(farmingStatus.remainingTime || 0);
      setClaimableTokens(farmingStatus.claimableTokens || 0);
      setAccumulatedTokens(farmingStatus.accumulatedTokens || 0);
      console.log('[FARMING STATUS UPDATE]', {
        claimableTokens: farmingStatus.claimableTokens,
        accumulatedTokens: farmingStatus.accumulatedTokens,
        remainingTime: farmingStatus.remainingTime,
        isActive: farmingStatus.isActive,
      });
    }
  }, [farmingStatus]);

  // Countdown timer
  useEffect(() => {
    if (farmingStatus?.isActive && farmingTime > 0) {
      const timer = setInterval(() => {
        setFarmingTime((prev) => {
          if (prev <= 1) {
            refetchFarming();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [farmingStatus?.isActive, farmingTime, refetchFarming]);

  // Format time
  const formatTime = useCallback((seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }, []);

  // Calculate level progress
  const getLevelProgress = useCallback(() => {
    if (!user?.level || !user?.experience) return 0;
    
    const currentLevel = user.level;
    const currentXP = user.experience;
    const nextLevel = currentLevel + 1;
    
    // XP required for current and next level
    const currentLevelXP = currentLevel * 1000;
    const nextLevelXP = nextLevel * 1000;
    
    // Progress within current level range
    const xpInCurrentLevel = currentXP - currentLevelXP;
    const xpNeededForLevel = nextLevelXP - currentLevelXP;
    
    return Math.min((xpInCurrentLevel / xpNeededForLevel) * 100, 100);
  }, [user]);

  // Notifications modal
  const NotificationsModal = () => (
    <div className="space-y-3">
      {notifications.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-gray-400">No notifications yet</p>
          <p className="text-gray-500 text-sm mt-2">Notifications about your farming, tasks, and rewards will appear here</p>
        </div>
      ) : (
        notifications.map((notification) => (
          <SwipeableNotification
            key={notification.id}
            id={notification.id}
            message={cleanMessage(notification.message)}
            type={notification.type}
            created_at={notification.created_at}
            is_read={notification.is_read}
            onDelete={(id) => deleteNotification(id)}
          />
        ))
      )}
    </div>
  );

  // Claim rewards modal
  const ClaimModal = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-20 h-20 mx-auto bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center mb-4">
          <Gift className="w-10 h-10 text-white" />
        </div>
        <h3 className="text-white text-xl font-bold">Farming Complete!</h3>
        <p className="text-gray-400">Your farming session is complete</p>
      </div>
      
      <div className="bg-gray-800/50 rounded-2xl p-4 border border-green-500/30">
        <div className="text-center">
          <p className="text-green-400 text-3xl font-bold">{claimableTokens.toLocaleString()}</p>
          <p className="text-gray-400">PZPNY Tokens</p>
          {user?.is_premium && (
            <p className="text-yellow-400 text-sm mt-1">
              <Crown className="w-3 h-3 inline mr-1" />
              Includes Premium bonus!
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2 text-sm text-gray-400">
        <div className="flex justify-between">
          <span>Base reward:</span>
          <span className="text-white">
            {Math.floor(claimableTokens / (user?.is_premium ? 1.33 : 1))} tokens
          </span>
        </div>
        {user?.is_premium && (
          <div className="flex justify-between">
            <span>Premium bonus (3x level rewards):</span>
            <span className="text-yellow-400">
              +{Math.round(claimableTokens - claimableTokens / 1.33)} tokens
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span>XP earned:</span>
          <span className="text-cyan-400">+{Math.floor(claimableTokens / 10)} XP</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          console.log('[CLAIM BUTTON] Clicked, claimableTokens:', claimableTokens);
          claimFarmingMutation.mutate();
        }}
        disabled={claimFarmingMutation.isPending || claimableTokens <= 0}
        className={`w-full font-bold py-4 rounded-xl transition-colors duration-200 ${
          claimFarmingMutation.isPending || claimableTokens <= 0
            ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
            : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white shadow-lg hover:shadow-xl'
        }`}
      >
        {claimFarmingMutation.isPending ? (
          <span className="flex items-center justify-center">
            <svg
              className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            CLAIMING...
          </span>
        ) : (
          <span className="flex items-center justify-center">
            <Gift className="w-5 h-5 mr-2" />
            CLAIM TOKENS
          </span>
        )}
      </button>
    </div>
  );

  // Stake tokens modal
  const StakeModal = () => (
    <div className="space-y-4">
      <div className="text-center">
        <h3 className="text-purple-400 text-xl font-bold">Stake Your Tokens</h3>
        <p className="text-gray-400">Earn passive income through staking</p>
      </div>
      
      <div className="bg-gray-800/50 rounded-2xl p-4 border border-purple-500/30">
        <div className="text-center mb-4">
          <p className="text-gray-400">Available to stake</p>
          <p className="text-white text-2xl font-bold">{(user?.tokens || 0).toLocaleString()} PZPNY</p>
        </div>
        
        <div className="space-y-3">
          <div>
            <label className="text-white text-sm font-medium">Stake Amount</label>
            <div className="flex mt-1">
              <input
                type="number"
                value={stakingAmount}
                onChange={(e) => {
                  const value = e.target.value;
                  console.log('[STAKE INPUT] Input changed:', value, 'raw value');
                  
                  // Allow empty string for deletion, convert to number only when not empty
                  if (value === '') {
                    setStakingAmount('');
                    console.log('[STAKE INPUT] Set to empty string');
                  } else {
                    const numValue = Math.max(0, Number(value));
                    setStakingAmount(numValue);
                    console.log('[STAKE INPUT] Set to number:', numValue);
                  }
                }}
                min="0"
                step="1"
                max={user?.tokens || 0}
                className="flex-1 bg-gray-800/80 text-white rounded-l-lg p-3 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                placeholder="0"
                inputMode="numeric"
                pattern="[0-9]*"
              />
              <div className="flex">
                <button
                  type="button"
                  onClick={() => {
                    const amount = Math.floor((user?.tokens || 0) * 0.5);
                    console.log('[50% BUTTON] Setting 50% amount:', amount, 'user tokens:', user?.tokens);
                    setStakingAmount(amount);
                  }}
                  className="bg-gradient-to-r from-orange-600/80 to-orange-700/80 hover:from-orange-600 hover:to-orange-700 text-white px-3 py-2 font-medium transition-colors"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const amount = user?.tokens || 0;
                    console.log('[MAX BUTTON] Setting MAX amount:', amount, 'user tokens:', user?.tokens);
                    setStakingAmount(amount);
                  }}
                  className="bg-gradient-to-r from-orange-500/80 to-orange-600/80 hover:from-orange-500 hover:to-orange-600 text-white px-3 py-2 rounded-r-lg font-medium transition-colors"
                >
                  MAX
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Available: {(user?.tokens || 0).toLocaleString()} PZPNY
            </p>
          </div>
        </div>
      </div>

      {!stakesLoading && !stakesError && activeStakes && activeStakes.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-white font-semibold">Your Active Stakes</h4>
          {activeStakes.map((stake) => (
            <div key={stake.id} className="bg-purple-500/10 border border-purple-500/30 p-3 rounded-2xl">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-white font-medium">{(stake.amount || 0).toLocaleString()} PZPNY</p>
                  <p className="text-gray-400 text-sm">{stake.period || 'Unknown'} • {stake.apy || 0}% APY</p>
                </div>
                <div className="text-right">
                  <p className="text-green-400 font-bold">+{(stake.rewards || 0).toLocaleString()}</p>
                  <p className="text-gray-400 text-sm">
                    {Math.floor((stake.timeLeft || 0) / (24 * 60 * 60))} days left
                  </p>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-gray-700/30">
                <div className="flex justify-between items-center">
                  <p className="text-xs text-gray-400">Accrued rewards:</p>
                  <p className="text-xs text-green-400 font-medium">
                    {Math.floor(
                      stake.rewards || 0
                    ).toLocaleString()} PZPNY
                  </p>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Rewards are automatically added to your balance when the staking period ends.
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {[
          { id: 1, name: '3 Months', duration: 90, apy: 45, premiumBonus: 10, minAmount: 1000 },
          { id: 2, name: '6 Months', duration: 180, apy: 85, premiumBonus: 35, minAmount: 1000 },
          { id: 3, name: '12 Months', duration: 365, apy: 300, premiumBonus: 190, minAmount: 1000 }
        ].map((plan) => (
          <div 
            key={plan.id}
            onClick={() => setSelectedPlan(plan)}
            className={`bg-blue-500/10 border p-4 rounded-2xl cursor-pointer transition-colors duration-300 ${
              selectedPlan?.id === plan.id 
                ? 'border-blue-500 shadow-lg' 
                : 'border-blue-500/30 hover:border-blue-500/50 hover:shadow-md'
            }`}
          >
            <div className="flex justify-between items-center">
              <div>
                <h4 className="text-blue-400 font-semibold">{plan.name}</h4>
                <p className="text-gray-400 text-sm">{plan.duration} days lock</p>
              </div>
              <div className="text-right">
                <p className="text-white font-bold">
                  {user?.is_premium ? plan.apy + plan.premiumBonus : plan.apy}% APY
                </p>
                {user?.is_premium && (
                  <p className="text-blue-400 text-sm">+{plan.premiumBonus}% Premium Bonus</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => {
          const numStakingAmount = Number(stakingAmount);
          console.log('[STAKE BUTTON] Debug info:', {
            selectedPlan: selectedPlan,
            stakingAmount: stakingAmount,
            numStakingAmount: numStakingAmount,
            isPending: createStakeMutation.isPending,
            condition: selectedPlan && numStakingAmount > 0,
            buttonDisabled: numStakingAmount <= 0 || !selectedPlan || createStakeMutation.isPending
          });
          
          if (selectedPlan && numStakingAmount > 0) {
            console.log('[STAKE BUTTON] Attempting stake...', { planId: selectedPlan.id, amount: numStakingAmount });
            createStakeMutation.mutate({ planId: selectedPlan.id, amount: numStakingAmount });
          } else {
            console.log('[STAKE BUTTON] Conditions not met:', {
              hasSelectedPlan: !!selectedPlan,
              hasAmount: numStakingAmount > 0,
              amount: stakingAmount,
              numAmount: numStakingAmount
            });
          }
        }}
        disabled={false}
        className={`w-full font-bold py-4 rounded-xl transition-colors duration-200 ${
          Number(stakingAmount) > 0 && selectedPlan && !createStakeMutation.isPending
            ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-lg hover:shadow-xl'
            : 'bg-gray-700 text-gray-400 cursor-not-allowed'
        }`}
      >
        {createStakeMutation.isPending ? 'PROCESSING...' : 'STAKE TOKENS'}
      </button>
    </div>
  );



  return (
    <div className="p-4">
      <div className="max-w-md mx-auto relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-10 left-10 w-72 h-72 rounded-full blur-3xl opacity-20" />
          <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full blur-3xl opacity-20" />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl opacity-10" />
        </div>

        <div className="relative z-10">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5">
                    <div className="w-full h-full rounded-full bg-[#0F1419] overflow-hidden flex items-center justify-center">
                      {user?.avatar?.startsWith('http') || user?.avatar?.startsWith('/') || user?.avatar?.startsWith('data:') ? (
                        <img 
                          src={user.avatar}
                          alt={user.username} 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl">{user?.avatar || '🧑‍🦲'}</span>
                      )}
                    </div>
                  </div>
                  {user?.is_premium && (
                    <div className="absolute -top-1 -right-1">
                      <Crown className="w-4 h-4 text-yellow-400" />
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent">
                    {user?.username || 'Anonymous'}
                  </h2>
                  <div className="flex items-center space-x-2 text-sm">
                    <span className="text-cyan-400">Level {user?.level || 1}</span>
                  </div>
                </div>
              </div>
              <div className="flex space-x-2">
                <button 
                  onClick={() => {
                    setShowModal('notifications');
                    // Mark all notifications as read when opening
                    if (unreadCount > 0) {
                      markAllAsRead();
                    }
                  }}
                  className="relative p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <div className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs font-bold">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    </div>
                  )}
                </button>
                <button 
                  onClick={() => navigate('/profile')}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                  title="Profile"
                >
                  <User className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => navigate('/shop')}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                  title="Shop"
                >
                  <ShoppingBag className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-400">Experience</span>
                <span className="text-cyan-400">
                  {user?.experience || 0}/{((user?.level || 1) + 1) * 1000}
                </span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-cyan-500 to-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${getLevelProgress()}%` }}
                />
              </div>
            </div>

            <div className="bg-gradient-to-r from-purple-600/10 to-blue-600/10 backdrop-blur-md rounded-2xl p-4 border border-purple-600/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <span className="text-3xl">🍕</span>
                    <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">PZPNY Balance</p>
                    <p className="text-2xl font-bold text-white">
                      {(user?.tokens || 0).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-gray-400 text-sm">Referral Link</p>
                  <button
                    onClick={() => {
                      const fullLink = `https://t.me/pizzapenybot?start=${user?.referral_code?.toLowerCase()}`;
                      navigator.clipboard.writeText(fullLink);
                      toast.success('Referral link copied!');
                    }}
                    className="text-lg font-mono font-semibold text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                    title="Click to copy referral link"
                  >
                    {user?.referral_code?.toUpperCase() || 'Loading...'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <div className="bg-gradient-to-r from-green-600/10 to-emerald-600/10 backdrop-blur-md rounded-2xl p-5 border border-green-600/20">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold flex items-center space-x-2">
                  <Flame className="w-5 h-5 text-orange-400" />
                  <span>PZPNY Farming</span>
                </h3>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  farmingStatus?.isActive 
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30' 
                    : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                }`}>
                  {farmingStatus?.isActive ? '● Active' : '○ Idle'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-black/30 rounded-xl p-3">
                  <p className="text-gray-400 text-sm mb-1">
                    {farmingStatus?.isActive ? 'Accumulated' : 'Ready to Claim'}
                  </p>
                  <p className="text-2xl font-bold text-green-400">
                    {farmingStatus?.isActive 
                      ? accumulatedTokens.toLocaleString()
                      : claimableTokens.toLocaleString()}
                  </p>
                  {farmingStatus?.isActive && (
                    <p className="text-xs text-gray-400 mt-1">
                      Claim when complete
                    </p>
                  )}
                </div>
                <div className="bg-black/30 rounded-xl p-3">
                  <p className="text-gray-400 text-sm mb-1">Time Left</p>
                  <p className="text-xl font-mono font-bold text-cyan-400">
                    {formatTime(farmingTime)}
                  </p>
                </div>
              </div>

              <div className="w-full bg-gray-800 rounded-full h-3 mb-4">
                <div 
                  className="bg-gradient-to-r from-green-500 to-emerald-600 h-3 rounded-full transition-all duration-500"
                  style={{
                    width: `${farmingStatus?.isActive 
                      ? ((28800 - farmingTime) / 28800) * 100 
                      : (claimableTokens > 0 ? 100 : 0)}%`
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {!farmingStatus?.isActive ? (
                  <button
                    onClick={() => {
                      console.log('[START BUTTON] Clicked');
                      startFarmingMutation.mutate();
                    }}
                    disabled={startFarmingMutation.isPending}
                    className="flex items-center justify-center space-x-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 px-4 py-3 rounded-xl font-semibold transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    <span>START</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      console.log('[STOP BUTTON] Clicked');
                      if (!connected) {
                        toast.error('Please connect your TON wallet first!');
                        return;
                      }
                      stopFarmingMutation.mutate();
                    }}
                    disabled={stopFarmingMutation.isPending || !connected}
                    className={`flex items-center justify-center space-x-2 px-4 py-3 rounded-xl font-semibold transition-colors ${
                      connected
                        ? 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500'
                        : 'bg-gray-700 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <Pause className="w-4 h-4" />
                    <span>{connected ? 'STOP' : 'WALLET REQUIRED'}</span>
                  </button>
                )}
                
                <button
                  onClick={() => {
                    console.log('[CLAIM MODAL BUTTON] Clicked, tokens:', claimableTokens);
                    setShowModal('claim');
                  }}
                  disabled={claimableTokens <= 0}
                  className={`flex items-center justify-center space-x-2 px-4 py-3 rounded-xl font-semibold transition-colors ${
                    claimableTokens > 0
                      ? 'bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500'
                      : 'bg-gray-700 cursor-not-allowed opacity-50'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                  <span>CLAIM</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <button
              onClick={() => {
                console.log('[STAKE MODAL] Opening stake modal, current showModal:', showModal);
                setShowModal('stake');
                console.log('[STAKE MODAL] showModal set to stake');
              }}
              className="bg-gradient-to-r from-purple-600/10 to-pink-600/10 backdrop-blur-md rounded-2xl p-6 border border-purple-600/20 hover:border-purple-600/40 transition-colors"
            >
              <Zap className="w-8 h-8 text-purple-400 mx-auto mb-2" />
              <p className="font-semibold text-white">Stake</p>
              <p className="text-sm text-gray-400">Earn passive income</p>
            </button>

            <button
              onClick={() => setShowModal('send')}
              className="bg-gradient-to-r from-blue-600/10 to-cyan-600/10 backdrop-blur-md rounded-2xl p-6 border border-blue-600/20 hover:border-blue-600/40 transition-colors"
            >
              <Send className="w-8 h-8 text-blue-400 mx-auto mb-2" />
              <p className="font-semibold text-white">Send</p>
              <p className="text-sm text-gray-400">Transfer tokens</p>
            </button>
          </div>

          <div className="mb-6">
            <button
              onClick={() => navigate('/games')}
              className="w-full bg-gradient-to-r from-orange-600/10 to-red-600/10 backdrop-blur-md rounded-2xl p-6 border border-orange-600/20 hover:border-orange-600/40 transition-colors"
            >
              <div className="flex items-center justify-center space-x-3">
                <Play className="w-10 h-10 text-orange-400" />
                <div className="text-left">
                  <p className="font-bold text-xl text-white">PLAY GAMES</p>
                  <p className="text-sm text-gray-400">Win tokens and have fun!</p>
                </div>
              </div>
            </button>
          </div>

          <div className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-5 border border-gray-700/20 mb-6">
            <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
              <BarChart3 className="w-5 h-5 text-cyan-400" />
              <span>Today's Performance</span>
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-orange-400">
                  +{dailyStats?.data.tokensEarned || 0}
                </p>
                <p className="text-sm text-gray-400">Total Tokens</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-400">
                  {dailyStats?.data.tasksCompleted || 0}
                </p>
                <p className="text-sm text-gray-400">Tasks</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-purple-400">
                  +{dailyStats?.data.xpEarned || 0}
                </p>
                <p className="text-sm text-gray-400">XP</p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-gray-700/50">
              <p className="text-sm text-gray-400 mb-2">Earnings Breakdown:</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">🍃 Farming:</span>
                  <span className="text-green-400 font-medium">+{dailyStats?.data.farmingTokens || 0} tokens</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">✓ Tasks:</span>
                  <span className="text-green-400 font-medium">+{dailyStats?.data.taskTokens || 0} tokens</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">🎮 Games:</span>
                  <span className="text-green-400 font-medium">+{dailyStats?.data.gameTokens || 0} tokens</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-r from-yellow-600/10 to-orange-600/10 backdrop-blur-md rounded-2xl p-5 border border-yellow-600/20 mb-6">
            <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
              <Award className="w-5 h-5 text-yellow-400" />
              <span>Level {user?.level || 1} Bonuses</span>
            </h3>
            
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="text-center bg-black/20 rounded-xl p-3">
                <Coins className="w-6 h-6 text-yellow-400 mx-auto mb-1" />
                <p className="text-sm font-bold text-yellow-400">+{(user?.level || 1) * 2}%</p>
                <p className="text-xs text-gray-400">Earnings</p>
              </div>
              <div className="text-center bg-black/20 rounded-xl p-3">
                <Zap className="w-6 h-6 text-purple-400 mx-auto mb-1" />
                <p className="text-sm font-bold text-purple-400">+{(user?.level || 1) * 2}%</p>
                <p className="text-xs text-gray-400">APY</p>
              </div>
              <div className="text-center bg-black/20 rounded-xl p-3">
                <Target className="w-6 h-6 text-green-400 mx-auto mb-1" />
                <p className="text-sm font-bold text-green-400">+{(user?.level || 1) * 3}%</p>
                <p className="text-xs text-gray-400">Farming</p>
              </div>
            </div>
            
            {user?.is_premium && (
              <div className="bg-black/30 rounded-xl p-3 border border-yellow-500/20 mb-4">
                <p className="text-sm text-yellow-400 flex items-center">
                  <Crown className="w-4 h-4 mr-2" />
                  Premium members get 3x more tokens on level rewards!
                </p>
              </div>
            )}
            
            <div className="bg-black/30 rounded-xl p-3 border border-gray-600/20">
              <p className="text-sm text-gray-400">
                Level up by earning XP through completing tasks, farming, and playing games. 
                Each level grants automatic bonuses to all your earnings.
              </p>
              <p className="text-sm text-green-400 mt-2 flex items-center">
                <Award className="w-4 h-4 mr-2" />
                Level rewards are automatically added to your account when you level up!
              </p>
            </div>
          </div>
          
          <LevelProgressWidget />

          <div className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-4 border border-gray-700/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-3">
                <Wallet className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="font-medium">TON Wallet</h3>
                  <p className="text-sm text-gray-400">
                    {connected ? 'Connected' : 'Connect to access features'}
                  </p>
                </div>
              </div>
              <TonConnectButton />
            </div>
            
            {!isWalletLoading && connected && (
              <div className="mt-3 pt-3 border-t border-gray-600/20">
                {walletStatus?.has_wallet && (
                  <div className="flex items-center">
                    <Wallet className="w-4 h-4 text-green-400 mr-2" />
                    <span className="text-sm text-green-400">
                      {walletStatus.has_received_reward 
                        ? 'Wallet Connected and Reward Claimed' 
                        : 'Wallet Connected'}
                    </span>
                  </div>
                )}
                
                {walletStatus?.has_wallet && !walletStatus?.has_received_reward && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center">
                        <Gift className="w-4 h-4 text-yellow-400 mr-2" />
                        <span className="text-sm font-medium text-white">One-time Wallet Reward</span>
                      </div>
                      <span className="text-cyan-400 font-bold">1,000 PZPNY</span>
                    </div>
                    <button
                      onClick={() => setShowConnectModal(true)}
                      className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-bold py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
                    >
                      <Gift className="w-4 h-4" />
                      <span>Claim Reward</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {isOffline && (
            <div className="mt-6 bg-yellow-500/20 border border-yellow-500/50 rounded-xl p-4">
              <div className="flex items-center space-x-2">
                <Info className="w-5 h-5 text-yellow-400" />
                <p className="text-yellow-400">You're offline - Actions will sync when connected</p>
              </div>
            </div>
          )}
        </div>

        <SlideUpModal
          isOpen={showModal === 'notifications'}
          title="Notifications"
          onClose={() => setShowModal(null)}
          size="lg"
        >
          <NotificationsModal />
        </SlideUpModal>

        <SlideUpModal
          isOpen={showModal === 'claim'}
          title="Claim Rewards"
          onClose={() => setShowModal(null)}
        >
          <ClaimModal />
        </SlideUpModal>

        <SlideUpModal
          isOpen={showModal === 'stake'}
          title="Stake Tokens"
          onClose={() => setShowModal(null)}
          size="lg"
        >
          <StakeModal />
        </SlideUpModal>

        <SlideUpModal
          isOpen={showModal === 'send'}
          title="Send Tokens"
          onClose={() => setShowModal(null)}
        >
          <SendTokensModal 
            onClose={() => setShowModal(null)}
            refreshUser={refreshUser}
          />
        </SlideUpModal>

        <WalletConnectModal
          isOpen={showConnectModal}
          onClose={() => setShowConnectModal(false)}
          onConnect={connectWallet}
          hasReceivedReward={!!walletStatus?.has_received_reward}
          isConnecting={isConnecting}
        />
      </div>
    </div>
  );
};

export default HomePage;