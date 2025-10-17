import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Clock, Shield, 
  Info, Crown
} from 'lucide-react';
import toast from 'react-hot-toast';

import Modal from '../components/Modal';
import { api } from '../utils/api';
import { useAuth } from '../hooks/useAuth';

interface StakingPlan {
  id: number;
  name: string;
  duration: string;
  durationDays: number;
  baseApy: number;
  premiumBonus: number;
  minAmount: number;
  maxAmount: number;
  color: string;
  features: string[];
  hasNftReward?: boolean;
}

interface UserStake {
  id: number;
  amount: number;
  planId: number;
  apy: number;
  startDate: string;
  endDate: string;
  rewards: number;
  status: 'active' | 'completed' | 'pending';
  canClaim: boolean;
  timeLeft: number;
}

interface StakingStats {
  totalStaked: number;
  totalRewards: number;
  activeStakes: number;
  completedStakes: number;
  availableBalance: number;
}

export const StakePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [selectedPlan, setSelectedPlan] = useState<StakingPlan | null>(null);
  const [stakeAmount, setStakeAmount] = useState('');
  const [showStakeModal, setShowStakeModal] = useState(false);
  const [optimisticBalance, setOptimisticBalance] = useState<number | null>(null);
  const isPremium = user?.is_premium || false;
  
  // Use optimistic balance if available, otherwise use user balance
  const displayBalance = optimisticBalance !== null ? optimisticBalance : (user?.tokens || 0);
  
  // Debug logging
  console.log('StakePage balance debug:', {
    userTokens: user?.tokens,
    optimisticBalance,
    displayBalance
  });

  // Staking plans - clean backup version
  const stakingPlans: StakingPlan[] = [
    {
      id: 1,
      name: '3 Months',
      duration: '3 months',
      durationDays: 90,
      baseApy: 45,
      premiumBonus: 10,
      minAmount: 100,
      maxAmount: 100000,
      color: 'blue',
      features: ['Flexible withdrawal', 'Daily rewards', 'No lock-in fee']
    },
    {
      id: 2,
      name: '6 Months',
      duration: '6 months',
      durationDays: 180,
      baseApy: 94,
      premiumBonus: 10,
      minAmount: 500,
      maxAmount: 500000,
      color: 'purple',
      features: ['Higher rewards', 'Weekly bonuses', 'Priority support']
    },
    {
      id: 3,
      name: '12 Months',
      duration: '12 months',
      durationDays: 365,
      baseApy: 150,
      premiumBonus: 30,
      minAmount: 1000,
      maxAmount: 1000000,
      color: 'yellow',
      features: ['Maximum rewards', 'Exclusive NFT reward', 'VIP benefits'],
      hasNftReward: true
    }
  ];

  // Get user stakes
  const { data: userStakes = [], refetch: refetchStakes } = useQuery<UserStake[]>({
    queryKey: ['userStakes'],
    queryFn: async () => {
      const response = await api.get('/staking/my-stakes');
      console.log('User stakes response:', response.data);
      return response.data;
    },
    enabled: !!user,
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Get staking stats
  const { data: stakingStats, refetch: refetchStats } = useQuery<StakingStats>({
    queryKey: ['stakingStats'],
    queryFn: async () => {
      const response = await api.get('/staking/stats');
      return response.data;
    },
    enabled: !!user,
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Create stake mutation
  const createStakeMutation = useMutation({
    onMutate: async ({ planId, amount }: { planId: number; amount: number }) => {
      // Optimistically update balance immediately BEFORE API call
      const currentBalance = user?.tokens || 0;
      console.log('Setting optimistic balance:', currentBalance - amount);
      setOptimisticBalance(currentBalance - amount);
      
      return { previousBalance: currentBalance };
    },
    mutationFn: async ({ planId, amount }: { planId: number; amount: number }) => {
      const response = await api.post('/staking/create', { planId, amount });
      return response.data;
    },
    onSuccess: async () => {
      toast.success('Successfully created stake!');
      
      // Close modal first for immediate feedback
      setShowStakeModal(false);
      setSelectedPlan(null);
      setStakeAmount('');
      
      // Clear ALL React Query cache aggressively
      queryClient.clear();
      
      // Force refresh user data immediately
      console.log('Before refreshUser, user tokens:', user?.tokens);
      await refreshUser(true);
      console.log('After refreshUser, user tokens:', user?.tokens);
      
      // Then refetch other data
      await Promise.all([
        refetchStakes(),
        refetchStats()
      ]);
      
      // Clear optimistic balance after real data loads
      setTimeout(() => {
        console.log('Clearing optimistic balance, real user tokens:', user?.tokens);
        setOptimisticBalance(null);
        
        // If balance still doesn't match, force page reload as last resort
        if (user?.tokens && user.tokens > 20000) {
          console.log('Balance still not updated, forcing page reload');
          window.location.reload();
        }
      }, 1000);
    },
    onError: () => {
      // Reset optimistic balance on error
      setOptimisticBalance(null);
      toast.error('Failed to create stake. Please try again.');
    },
  });

  // Claim rewards mutation
  const claimRewardsMutation = useMutation({
    mutationFn: async (stakeId: number) => {
      const response = await api.post(`/staking/${stakeId}/claim`);
      return response.data;
    },
    onSuccess: async () => {
      toast.success('Rewards claimed successfully!');
      
      // Immediately invalidate and refetch all related data
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['userStakes'] }),
        queryClient.invalidateQueries({ queryKey: ['stakingStats'] }),
        queryClient.invalidateQueries({ queryKey: ['user'] }),
        queryClient.invalidateQueries({ queryKey: ['userProfile'] }),
        refreshUser(true), // Force refresh user balance immediately
        refetchStakes(),
        refetchStats()
      ]);
    },
    onError: () => {
      toast.error('Failed to claim rewards. Please try again.');
    },
  });

  const getPlanColor = (color: string) => {
    switch(color) {
      case 'blue': return 'from-blue-500/20 to-cyan-500/20 border-blue-500/30';
      case 'purple': return 'from-purple-500/20 to-pink-500/20 border-purple-500/30';
      case 'yellow': return 'from-yellow-500/20 to-orange-500/20 border-yellow-500/30';
      default: return 'from-gray-500/20 to-gray-600/20 border-gray-500/30';
    }
  };

  const formatTime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    if (days > 0) {
      return `${days} days ${hours}h`;
    }
    return `${hours} hours`;
  };

  const handleStake = () => {
    const parsedAmount = parseInt(stakeAmount, 10);
    if (selectedPlan && parsedAmount > 0 && !isNaN(parsedAmount)) {
      createStakeMutation.mutate({ planId: selectedPlan.id, amount: parsedAmount });
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-white text-3xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
          PZPNY Staking
        </h2>
        <p className="text-gray-400 mt-2">Stake your tokens and earn passive income</p>
      </div>

      {/* Staking Stats */}
      {stakingStats && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-purple-400 font-semibold">Total Staked</h3>
              <p className="text-white text-2xl font-bold mt-1">{stakingStats.totalStaked.toLocaleString()}</p>
              <p className="text-gray-400 text-sm">PZPNY</p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-green-400 font-semibold">Total Rewards</h3>
              <p className="text-white text-2xl font-bold mt-1">{stakingStats.totalRewards.toLocaleString()}</p>
              <p className="text-gray-400 text-sm">PZPNY Earned</p>
            </div>
          </div>
        </div>
      )}

      {/* Available balance */}
      <div className="bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 p-4 rounded-2xl backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-orange-400 font-semibold">Available to Stake</h3>
            <p className="text-white text-3xl font-bold">{displayBalance.toLocaleString()} PZPNY</p>
          </div>
          <Shield className="w-8 h-8 text-orange-400" />
        </div>
      </div>

      {/* Staking Plans */}
      <div className="space-y-4">
        <h3 className="text-white text-xl font-bold">Staking Plans</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {stakingPlans.map(plan => (
            <div key={plan.id} className={`bg-gradient-to-br ${getPlanColor(plan.color)} p-6 rounded-2xl backdrop-blur-md hover:scale-105 transition-all duration-300 cursor-pointer`}>
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-white font-bold text-lg">{plan.name}</h4>
                {plan.hasNftReward && (
                  <span className="bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded-full text-xs font-semibold">
                    +NFT
                  </span>
                )}
              </div>
              
              <div className="text-center mb-4">
                <p className="text-4xl font-bold text-white">
                  {isPremium ? plan.baseApy + plan.premiumBonus : plan.baseApy}%
                </p>
                <p className="text-gray-400 text-sm">APY</p>
                {isPremium && plan.premiumBonus > 0 && (
                  <p className="text-yellow-400 text-sm mt-1">
                    <Crown className="w-3 h-3 inline mr-1" />
                    +{plan.premiumBonus}% Premium Bonus
                  </p>
                )}
              </div>

              <div className="space-y-2 mb-4">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs">✓</span>
                    </div>
                    <span className="text-gray-300 text-sm">{feature}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between text-sm text-gray-400 mb-4">
                <span>Min: {plan.minAmount.toLocaleString()}</span>
                <span>Max: {plan.maxAmount.toLocaleString()}</span>
              </div>

              <button
                onClick={() => {
                  setSelectedPlan(plan);
                  setShowStakeModal(true);
                }}
                className={`w-full bg-gradient-to-r ${
                  plan.color === 'blue' ? 'from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500' :
                  plan.color === 'purple' ? 'from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500' :
                  'from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500'
                } text-white font-bold py-3 rounded-xl transition-all duration-300`}
              >
                STAKE NOW
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Active Stakes */}
      <div className="space-y-4">
        <h3 className="text-white text-xl font-bold">Your Active Stakes</h3>
        {userStakes.length === 0 ? (
          <div className="bg-gray-800/50 border border-gray-700 p-6 rounded-2xl backdrop-blur-md text-center">
            <p className="text-gray-400">No active stakes found. Create your first stake to start earning rewards!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {userStakes.map(stake => {
              const plan = stakingPlans.find(p => p.id === stake.planId);
              if (!plan) return null;

              return (
                <div key={stake.id} className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-4 rounded-2xl border border-gray-700/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-white font-semibold">{stake.amount.toLocaleString()} PZPNY</h4>
                      <p className="text-gray-400 text-sm">{plan.name} • {stake.apy}% APY</p>
                      <div className="flex items-center space-x-2 mt-1">
                        <Clock className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-400 text-sm">{formatTime(stake.timeLeft)} left</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-green-400 font-bold text-lg">+{stake.rewards.toLocaleString()}</p>
                      <p className="text-gray-400 text-sm">Rewards</p>
                      {stake.canClaim && (
                        <button
                          onClick={() => claimRewardsMutation.mutate(stake.id)}
                          className="mt-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-all duration-300"
                        >
                          Claim
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Staking info */}
      <div className="bg-gradient-to-r from-cyan-500/10 to-purple-500/10 border border-cyan-500/30 p-4 rounded-2xl">
        <h3 className="text-cyan-400 font-semibold mb-2">
          <Info className="w-5 h-5 inline mr-2" />
          Staking Information
        </h3>
        <div className="text-sm text-gray-400 space-y-1">
          <p>• Rewards are calculated daily and can be claimed anytime</p>
          <p>• Premium users get bonus APY on all staking plans</p>
          <p>• Early withdrawal available with small penalty</p>
          <p>• NFT rewards for 12-month stakes are exclusive collectibles</p>
        </div>
      </div>

      {/* Premium benefits */}
      {isPremium && (
        <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/30 p-4 rounded-2xl">
          <div className="text-center">
            <h3 className="text-yellow-400 font-bold mb-2">
              <Crown className="w-5 h-5 inline mr-2" />
              Premium Staking Benefits
            </h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-400">3 Months:</span>
                <span className="text-yellow-400 font-semibold ml-2">+10% APY</span>
              </div>
              <div>
                <span className="text-gray-400">6 Months:</span>
                <span className="text-yellow-400 font-semibold ml-2">+10% APY</span>
              </div>
              <div>
                <span className="text-gray-400">12 Months:</span>
                <span className="text-yellow-400 font-semibold ml-2">+30% APY</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stake Modal */}
      {showStakeModal && selectedPlan && (
        <Modal
          title={`Stake ${selectedPlan.name}`}
          onClose={() => {
            setShowStakeModal(false);
            setSelectedPlan(null);
            setStakeAmount('');
          }}
        >
          <div className="space-y-4">
            <div className="text-center">
              <p className={`text-${selectedPlan.color}-400 text-xl font-bold`}>
                {user?.is_premium ? selectedPlan.baseApy + selectedPlan.premiumBonus : selectedPlan.baseApy}% APY
              </p>
              <p className="text-gray-400">Stake your PZPNY for {selectedPlan.duration}</p>
            </div>

            <div className="bg-gray-800/50 rounded-2xl p-4 border border-gray-700">
              <label className="text-white text-sm font-medium">Stake Amount</label>
              <div className="flex mt-1">
                <div
                  contentEditable
                  suppressContentEditableWarning={true}
                  onInput={(e) => {
                    const value = (e.target as HTMLDivElement).innerText.replace(/[^0-9]/g, '');
                    setStakeAmount(value);
                    (e.target as HTMLDivElement).innerText = value;
                  }}
                  onKeyDown={(e) => {
                    if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
                      e.preventDefault();
                    }
                  }}
                  className="flex-1 bg-gray-700 text-white rounded-l-lg p-3 border border-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/50 focus:outline-none min-h-[20px]"
                  data-placeholder={stakeAmount || "Type amount..."}
                  style={{
                    minHeight: '20px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden'
                  }}
                >
                  {stakeAmount}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const amount = Math.floor((user?.tokens || 0) * 0.5).toString();
                    setStakeAmount(amount);
                  }}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-3 font-medium"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const amount = Math.min(selectedPlan.maxAmount, user?.tokens || 0).toString();
                    setStakeAmount(amount);
                  }}
                  className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-3 rounded-r-lg font-medium"
                >
                  MAX
                </button>
              </div>
              <div className="flex justify-between text-sm mt-2">
                <span className="text-gray-400">Min: {selectedPlan.minAmount.toLocaleString()}</span>
                <span className="text-gray-400">Max: {Math.min(selectedPlan.maxAmount, user?.tokens || 0).toLocaleString()}</span>
              </div>
            </div>

            {/* Preview */}
            <div className="bg-gray-800/50 rounded-2xl p-4 border border-gray-700">
              <h4 className="text-white font-semibold mb-2">Stake Preview</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Amount:</span>
                  <span className="text-white">{(parseInt(stakeAmount) || 0).toLocaleString()} PZPNY</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Duration:</span>
                  <span className="text-white">{selectedPlan.duration}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">APY:</span>
                  <span className="text-white">
                    {isPremium ? selectedPlan.baseApy + selectedPlan.premiumBonus : selectedPlan.baseApy}%
                    {isPremium && selectedPlan.premiumBonus > 0 && (
                      <span className="text-yellow-400 text-xs ml-1">(+{selectedPlan.premiumBonus}% bonus)</span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span className="text-gray-400">Estimated Rewards:</span>
                  <span className="text-green-400">
                    +{Math.floor((parseInt(stakeAmount) || 0) * ((isPremium ? selectedPlan.baseApy + selectedPlan.premiumBonus : selectedPlan.baseApy) / 100) * (selectedPlan.durationDays / 365)).toLocaleString()} PZPNY
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleStake}
              disabled={!stakeAmount || (parseInt(stakeAmount) || 0) < selectedPlan.minAmount || (parseInt(stakeAmount) || 0) > Math.min(selectedPlan.maxAmount, user?.tokens || 0)}
              className={`w-full font-bold py-3 rounded-xl transition-all duration-300 ${
                stakeAmount && (parseInt(stakeAmount) || 0) >= selectedPlan.minAmount && (parseInt(stakeAmount) || 0) <= Math.min(selectedPlan.maxAmount, user?.tokens || 0)
                  ? `bg-gradient-to-r ${
                      selectedPlan.color === 'blue' ? 'from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500' :
                      selectedPlan.color === 'purple' ? 'from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500' :
                      'from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500'
                    } text-white`
                  : 'bg-gray-700 text-gray-400 cursor-not-allowed'
              }`}
            >
              CONFIRM STAKE
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};