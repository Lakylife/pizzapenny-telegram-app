// ValidatorPage.tsx - P Token Validator Staking (for wallet section only)
import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import { useNavigate } from 'react-router-dom';
import { Shield, TrendingUp, Coins, ArrowRight, AlertCircle, CheckCircle, Loader2, Users } from 'lucide-react';
import { api } from '../utils/api';
import toast from 'react-hot-toast';

interface ValidatorStatus {
  isValidator: boolean;
  validator?: {
    address: string;
    stakedAmount: number;
    weight: number;
    isActive: boolean;
    rewards: number;
  };
  message?: string;
}

interface ValidatorRequirements {
  minStake: number;
  maxWeight: number;
  weightDivider: number;
  feeSharePercentage: number;
  tokenSymbol: string;
}

interface ValidatorLeaderboard {
  validators: Array<{
    address: string;
    stakedAmount: number;
    weight: number;
    status: string;
  }>;
  totalValidators: number;
  totalStaked: number;
}

const ValidatorPage: React.FC = () => {
  const { user } = useAuth();
  const { hasBlockchainWallet, primaryWallet, blockchainWallet, loading: walletLoading } = useBlockchainWallet();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [validatorStatus, setValidatorStatus] = useState<ValidatorStatus | null>(null);
  const [requirements, setRequirements] = useState<ValidatorRequirements | null>(null);
  const [leaderboard, setLeaderboard] = useState<ValidatorLeaderboard | null>(null);
  const [stakeAmount, setStakeAmount] = useState<number>(10);
  const [staking, setStaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Determine which wallet address to use with useMemo
  const walletAddress = useMemo(() => 
    primaryWallet?.wallet_address || blockchainWallet?.address || '',
    [primaryWallet?.wallet_address, blockchainWallet?.address]
  );
  
  // Get blockchain balance directly from blockchain API - same as BridgePage
  const { data: pTokenBalance = 0 } = useQuery({
    queryKey: ['blockchain-balance', walletAddress],
    queryFn: async () => {
      if (!walletAddress) return 0;
      
      const response = await fetch(`/api/blockchain/address/${walletAddress}`);
      if (response.ok) {
        const data = await response.json();
        return data.accountBalance || data.balance || 0;
      }
      return 0;
    },
    enabled: !!walletAddress,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  useEffect(() => {
    if (!walletLoading && user && hasBlockchainWallet) {
      fetchValidatorData();
    }
  }, [user, hasBlockchainWallet, walletLoading, walletAddress]);

  const fetchValidatorData = async () => {
    try {
      setLoading(true);
      
      const [statusResponse, requirementsResponse, leaderboardResponse] = await Promise.all([
        api.get('/validators/status'),
        api.get('/validators/requirements'),
        api.get('/validators/leaderboard')
      ]);

      if (statusResponse.success) {
        setValidatorStatus(statusResponse);
      }
      
      if (requirementsResponse.success) {
        setRequirements(requirementsResponse.requirements);
      }
      
      if (leaderboardResponse.success) {
        setLeaderboard(leaderboardResponse);
      }

    } catch (error) {
      console.error('Error fetching validator data:', error);
      setError('Failed to load validator data');
    } finally {
      setLoading(false);
    }
  };


  const handleStake = async () => {
    if (!user || !walletAddress || stakeAmount < (requirements?.minStake || 10)) {
      setError(`Minimum stake amount is ${requirements?.minStake || 10} P tokens`);
      return;
    }

    if (pTokenBalance < stakeAmount) {
      setError('Insufficient P token balance. Bridge PZPNY to P tokens first.');
      return;
    }

    setStaking(true);
    setError(null);

    try {
      // Use the new stake-p-tokens endpoint that only stakes existing P tokens
      const response = await api.post('/validators/stake-p-tokens', {
        address: walletAddress,
        amount: stakeAmount,
        privateKey: primaryWallet?.api_secret || blockchainWallet?.apiSecret
      });

      if (response.success) {
        toast.success(`🎉 Successfully staked ${stakeAmount} P tokens!`);
        await fetchValidatorData();
        // Balance will be refreshed automatically by React Query
        setStakeAmount(requirements?.minStake || 10);
      } else {
        setError(response.error || 'Staking failed');
        toast.error('Staking failed');
      }
    } catch (error) {
      console.error('Staking error:', error);
      setError('Staking failed. Please try again.');
      toast.error('Staking failed');
    } finally {
      setStaking(false);
    }
  };

  if (walletLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-purple-400 mx-auto mb-4" />
          <p className="text-gray-400">Loading validator data...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    navigate('/');
    return null;
  }

  if (!hasBlockchainWallet) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <Shield className="w-16 h-16 text-purple-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Blockchain Wallet Required</h2>
          <p className="text-gray-400 mb-6">You need to create or import a blockchain wallet to become a validator.</p>
          <button
            onClick={() => navigate('/wallet')}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold py-3 px-6 rounded-xl transition-all"
          >
            Go to Wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 text-white">
      {/* Header */}
      <div className="px-6 pt-8 pb-6">
        <div className="flex items-center gap-3 mb-2">
          <Shield className="w-8 h-8 text-purple-400" />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            P Token Validators
          </h1>
        </div>
        <p className="text-gray-400">Stake your P tokens and help secure the network</p>
      </div>

      {/* P Token Balance Card */}
      <div className="mx-6 mb-6">
        <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Available P Tokens</p>
              <p className="text-3xl font-bold text-white">{typeof pTokenBalance === 'number' ? pTokenBalance.toFixed(2) : '0.00'}</p>
              <p className="text-purple-400 text-sm">₱ {walletAddress?.substring(0, 12)}...</p>
            </div>
            <div className="bg-purple-600/20 p-4 rounded-xl">
              <Coins className="w-8 h-8 text-purple-400" />
            </div>
          </div>
          
          {pTokenBalance < 10 && (
            <div className="mt-4 p-3 bg-yellow-600/10 border border-yellow-600/20 rounded-xl">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-yellow-400 mt-0.5" />
                <div className="text-sm">
                  <p className="text-yellow-200 font-medium">Need more P tokens?</p>
                  <p className="text-yellow-300/80">Bridge PZPNY to P tokens first to become a validator.</p>
                  <button
                    onClick={() => navigate('/wallet/bridge')}
                    className="text-yellow-400 hover:text-yellow-300 font-medium mt-1 inline-flex items-center gap-1"
                  >
                    Bridge PZPNY → P <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Validator Status */}
      {validatorStatus && validatorStatus.isValidator && (
        <div className="mx-6 mb-6">
          <div className="bg-green-600/10 border border-green-600/20 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="w-6 h-6 text-green-400" />
              <h2 className="text-xl font-bold text-green-400">Active Validator</h2>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-black/20 rounded-xl p-4">
                <p className="text-gray-400 text-sm">Staked Amount</p>
                <p className="text-2xl font-bold text-white">
                  {validatorStatus.validator?.stakedAmount.toLocaleString()} ₱
                </p>
              </div>
              <div className="bg-black/20 rounded-xl p-4">
                <p className="text-gray-400 text-sm">Validator Weight</p>
                <p className="text-2xl font-bold text-yellow-400">
                  {validatorStatus.validator?.weight.toFixed(2)}x
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Staking Form */}
      {!validatorStatus?.isValidator && pTokenBalance >= 10 && (
        <div className="mx-6 mb-6">
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-400" />
              Stake P Tokens
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Amount to Stake
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={stakeAmount}
                    onChange={(e) => setStakeAmount(Number(e.target.value))}
                    min={requirements?.minStake || 10}
                    max={pTokenBalance}
                    className="w-full bg-gray-800/50 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:border-purple-400 focus:outline-none"
                    placeholder={`Min. ${requirements?.minStake || 10} P`}
                  />
                  <div className="absolute right-4 top-3 text-gray-400">₱</div>
                </div>
                
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => setStakeAmount(requirements?.minStake || 10)}
                    className="text-xs bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded-lg"
                  >
                    MIN
                  </button>
                  <button
                    onClick={() => setStakeAmount(Math.floor(pTokenBalance * 0.5))}
                    className="text-xs bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded-lg"
                  >
                    50%
                  </button>
                  <button
                    onClick={() => setStakeAmount(pTokenBalance)}
                    className="text-xs bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded-lg"
                  >
                    MAX
                  </button>
                </div>
              </div>
              
              {requirements && (
                <div className="bg-blue-600/10 border border-blue-600/20 rounded-xl p-4 text-sm">
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">Your Weight:</span>
                    <span className="text-blue-400">{Math.min(stakeAmount / (requirements.weightDivider || 50), requirements.maxWeight || 10).toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">Fee Share:</span>
                    <span className="text-green-400">{requirements.feeSharePercentage || 50}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min. Stake:</span>
                    <span>{requirements.minStake || 10} ₱</span>
                  </div>
                </div>
              )}
              
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              )}
              
              <button
                onClick={handleStake}
                disabled={staking || stakeAmount < (requirements?.minStake || 10) || stakeAmount > pTokenBalance}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-600 disabled:to-gray-700 disabled:opacity-50 text-white font-bold py-4 px-6 rounded-xl transition-all duration-200 flex items-center justify-center gap-2"
              >
                {staking ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Staking...
                  </>
                ) : (
                  <>
                    <Shield className="w-5 h-5" />
                    Become Validator
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Requirements Card */}
      {requirements && (
        <div className="mx-6 mb-6">
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-blue-400" />
              Validator Benefits
            </h3>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-green-600/20 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <p className="text-white font-medium">Earn {requirements.feeSharePercentage}% of transaction fees</p>
                  <p className="text-gray-400 text-sm">Passive income from network activity</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-purple-600/20 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <p className="text-white font-medium">Reduced mining difficulty</p>
                  <p className="text-gray-400 text-sm">Easier block mining when staking</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center">
                  <Users className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <p className="text-white font-medium">Help secure the network</p>
                  <p className="text-gray-400 text-sm">Contribute to blockchain security</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Validators */}
      {leaderboard && leaderboard.validators.length > 0 && (
        <div className="mx-6 mb-6">
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-yellow-400" />
              Top Validators
            </h3>
            
            <div className="space-y-3">
              {leaderboard.validators.slice(0, 5).map((validator, index) => (
                <div key={validator.address} className="flex items-center justify-between p-3 bg-black/20 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      index === 0 ? 'bg-yellow-500 text-black' :
                      index === 1 ? 'bg-gray-400 text-black' :
                      index === 2 ? 'bg-yellow-600 text-black' :
                      'bg-purple-600 text-white'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">
                        {validator.address.substring(0, 6)}...{validator.address.substring(validator.address.length - 4)}
                      </p>
                      <p className="text-gray-400 text-xs">{validator.weight.toFixed(2)}x weight</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-bold text-sm">{validator.stakedAmount.toLocaleString()}</p>
                    <p className="text-gray-400 text-xs">₱ staked</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-4 pt-4 border-t border-white/10 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Total Validators:</span>
                <span className="text-white">{leaderboard.totalValidators}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ValidatorPage;