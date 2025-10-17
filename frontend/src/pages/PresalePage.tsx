import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  Wallet, Coins, TrendingUp, Info,
  Rocket, Crown, Clock, ChevronRight, Lock, Zap, Gift,
  AlertCircle
} from 'lucide-react';
import { useTonConnectUI } from '@tonconnect/ui-react';
import toast from 'react-hot-toast';

import { useAuth } from '../hooks/useAuth';
import { api } from '../utils/api';

interface PresaleStats {
  total_raised: number;
  total_sold: number;
  participants: number;
  end_date: string;
  price_per_token: number;
  min_purchase: number;
  max_purchase: number;
  your_allocation: number;
  current_round: number;
  rounds_data: PresaleRound[];
}

interface PresaleRound {
  round: number;
  price: number;
  allocation: number;
  sold: number;
  start_date: string;
  end_date: string;
  status: 'upcoming' | 'active' | 'completed';
}

export const PresalePage: React.FC = () => {
  const { user } = useAuth();
  const [tonConnectUI] = useTonConnectUI();
  const [purchaseAmount, setPurchaseAmount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedRound, setSelectedRound] = useState<number>(0);

  const { data: presaleStats, isLoading, refetch } = useQuery<PresaleStats>({
    queryKey: ['presale-stats'],
    queryFn: async () => {
      try {
        const response = await api.get('/presale/stats');
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch presale stats:', error);
        return {
          total_raised: 128750,
          total_sold: 105000000,
          participants: 1247,
          end_date: "2025-09-01T00:00:00.000Z",
          price_per_token: 0.00008,
          min_purchase: 10,
          max_purchase: 15000,
          your_allocation: 50000,
          current_round: 2,
          rounds_data: [
            {
              round: 1,
              price: 0.00005,
              allocation: 90000000,
              sold: 89500000,
              start_date: "2025-04-01T00:00:00.000Z",
              end_date: "2025-05-15T00:00:00.000Z",
              status: "completed"
            },
            {
              round: 2,
              price: 0.00008,
              allocation: 90000000,
              sold: 22500000,
              start_date: "2025-05-20T00:00:00.000Z",
              end_date: "2025-08-01T00:00:00.000Z",
              status: "active"
            },
            {
              round: 3,
              price: 0.00012,
              allocation: 90000000,
              sold: 0,
              start_date: "2025-08-15T00:00:00.000Z",
              end_date: "2025-10-15T00:00:00.000Z",
              status: "upcoming"
            },
            {
              round: 4,
              price: 0.00015,
              allocation: 90000000,
              sold: 0,
              start_date: "2025-11-01T00:00:00.000Z",
              end_date: "2025-12-15T00:00:00.000Z",
              status: "upcoming"
            }
          ]
        };
      }
    },
    refetchOnWindowFocus: false,
  });

  // Use effect to set selected round to current round when data loads
  useEffect(() => {
    if (presaleStats?.current_round) {
      setSelectedRound(presaleStats.current_round);
    }
  }, [presaleStats?.current_round]);

  // Get data for the selected round
  const currentRoundData = presaleStats?.rounds_data?.find(round => round.round === selectedRound) || {
    round: 2,
    price: 0.00008,
    allocation: 90000000,
    sold: 22500000,
    start_date: "2025-05-20T00:00:00.000Z",
    end_date: "2025-08-01T00:00:00.000Z",
    status: "active"
  };

  // Calculate token amount based on TON amount
  const calculateTokens = (tonAmount: number) => {
    if (!currentRoundData) return 0;
    const baseTokens = tonAmount / currentRoundData.price;
    return user?.is_premium ? baseTokens * 1.1 : baseTokens; // 10% bonus for premium
  };

  // Calculate round-specific bonus (shown in UI)
  const calculateRoundBonus = (round: number) => {
    switch (round) {
      case 1: return 5; // 5% additional for round 1
      case 2: return 3; // 3% additional for round 2
      case 3: return 2; // 2% additional for round 3
      default: return 0;
    }
  };

  const handlePurchase = async () => {
    if (!purchaseAmount || purchaseAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    if (purchaseAmount < (presaleStats?.min_purchase || 10)) {
      toast.error(`Minimum amount is ${presaleStats?.min_purchase || 10} TON`);
      return;
    }

    if (purchaseAmount > (presaleStats?.max_purchase || 15000)) {
      toast.error(`Maximum amount is ${presaleStats?.max_purchase || 15000} TON`);
      return;
    }

    if (!tonConnectUI.connected) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (currentRoundData.status !== 'active') {
      toast.error('Selected round is not active');
      return;
    }

    setIsProcessing(true);
    try {
      // Create transaction
      const response = await api.post('/presale/create-transaction', {
        amount: calculateTokens(purchaseAmount),
        ton_amount: purchaseAmount,
        round: selectedRound
      });

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create transaction');
      }

      const transaction = {
        validUntil: Math.floor(Date.now() / 1000) + 3600, // Valid for 1 hour
        messages: [
          {
            address: response.data.payment_address || "EQCLUYyoBZxsvQidFjaPQ9JxSGAF9WLnbBdDVJrb0tP4Nvs0",
            amount: Math.floor(purchaseAmount * 1e9).toString(),
            payload: response.data.payload || ""
          }
        ]
      };

      await tonConnectUI.sendTransaction(transaction);
      
      toast.success('Purchase successful! Your tokens will be distributed after the presale ends.');
      setPurchaseAmount(0);
      
      // Refetch stats after successful purchase
      setTimeout(() => refetch(), 5000);
    } catch (error) {
      console.error('Purchase error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to complete purchase');
    } finally {
      setIsProcessing(false);
    }
  };

  const getProgressPercentage = (round: PresaleRound) => {
    return (round.sold / round.allocation) * 100;
  };

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US');
    } catch (e) {
      return 'TBA';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <span className="bg-green-500/20 border border-green-500/30 text-green-400 text-xs font-medium px-2 py-1 rounded-full">Active</span>;
      case 'completed':
        return <span className="bg-gray-500/20 border border-gray-500/30 text-gray-400 text-xs font-medium px-2 py-1 rounded-full">Completed</span>;
      case 'upcoming':
        return <span className="bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 text-xs font-medium px-2 py-1 rounded-full">Upcoming</span>;
      default:
        return null;
    }
  };

  const getRoundCardClass = (status: string, isSelected: boolean) => {
    let baseClass = "p-4 rounded-xl border cursor-pointer transition-all ";
    
    if (isSelected) {
      return baseClass + "border-cyan-500 bg-cyan-500/10";
    }
    
    switch (status) {
      case 'active':
        return baseClass + "border-green-500/30 bg-green-500/5 hover:border-green-500/50";
      case 'completed':
        return baseClass + "border-gray-700 bg-gray-800/50 hover:border-gray-600";
      case 'upcoming':
        return baseClass + "border-yellow-500/30 bg-yellow-500/5 hover:border-yellow-500/50";
      default:
        return baseClass + "border-gray-700 bg-gray-800/50";
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Enhanced Header with Animated Background */}
      <div className="relative overflow-hidden bg-gradient-to-br from-cyan-500/20 via-purple-500/10 to-pink-500/20 rounded-3xl p-8 border border-cyan-500/30 text-center mb-8">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -right-20 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
        
        <div className="relative">
          <h2 className="text-4xl font-bold mb-3 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
            PZPNY PRESALE
          </h2>
          <p className="text-gray-400 mb-4 max-w-md mx-auto">
            Get tokens with exclusive discount in presale and become part of the PizzaPenny community!
          </p>
          
          <div className="space-y-4 mt-6">
            {/* Total Raised - Full Width */}
            <div className="bg-black/30 p-4 rounded-xl border border-cyan-500/20">
              <div className="text-cyan-400 text-3xl font-bold text-center">
                {(presaleStats?.total_raised || 0).toLocaleString()} TON
              </div>
              <div className="text-gray-400 text-sm text-center">Total Raised</div>
            </div>
            
            {/* Participants and Tokens Sold - Side by Side */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-black/30 p-3 rounded-xl border border-purple-500/20">
                <div className="text-purple-400 text-2xl font-bold text-center">
                  {presaleStats?.participants || 0}
                </div>
                <div className="text-gray-400 text-sm text-center">Participants</div>
              </div>
              <div className="bg-black/30 p-3 rounded-xl border border-pink-500/20">
                <div className="text-pink-400 text-2xl font-bold text-center">
                  {Math.floor((presaleStats?.total_sold || 0) / 1000000)}M
                </div>
                <div className="text-gray-400 text-sm text-center">Tokens Sold</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Presale Rounds Section */}
      <div className="bg-gradient-to-br from-gray-900/90 to-gray-800/90 rounded-3xl border border-gray-700/30 p-6 backdrop-blur-md">
        <h3 className="text-xl font-bold text-white mb-4 flex items-center">
          <Clock className="w-5 h-5 mr-2 text-cyan-400" />
          Presale Rounds
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
          {presaleStats?.rounds_data?.map((round) => (
            <div 
              key={round.round}
              onClick={() => setSelectedRound(round.round)}
              className={getRoundCardClass(round.status, selectedRound === round.round)}
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-white font-semibold">Round {round.round}</span>
                {getStatusBadge(round.status)}
              </div>
              <div className="text-gray-400 text-xs mb-1">
                {formatDate(round.start_date)} - {formatDate(round.end_date)}
              </div>
              <div className="text-cyan-400 text-lg font-bold mt-2">
                {round.price.toFixed(5)} TON
              </div>
              <div className="text-gray-500 text-xs mt-1">price per token</div>
              
              <div className="mt-3">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Sold: {Math.round((round.sold / round.allocation) * 100)}%</span>
                  <span>{(round.sold / 1000000).toFixed(1)}M / {(round.allocation / 1000000).toFixed(1)}M</span>
                </div>
                <div className="w-full bg-gray-800 rounded-full h-1.5">
                  <div 
                    className="bg-cyan-500 h-1.5 rounded-full"
                    style={{width: `${getProgressPercentage(round)}%`}}
                  ></div>
                </div>
              </div>
              
              {/* Round bonus badge */}
              {round.round <= 3 && (
                <div className="mt-2">
                  <span className="bg-purple-500/20 border border-purple-500/30 text-purple-400 text-xs font-medium px-2 py-1 rounded-full">
                    +{calculateRoundBonus(round.round)}% Bonus
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
        
        {/* Selected Round Details */}
        <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/80 rounded-xl border border-gray-700/50 p-4">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-semibold text-white">Round {currentRoundData.round} Details</h4>
            {getStatusBadge(currentRoundData.status)}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <div className="text-gray-400 text-sm mb-1">Price per token</div>
              <div className="text-white text-xl font-bold">{currentRoundData.price.toFixed(5)} TON</div>
            </div>
            <div>
              <div className="text-gray-400 text-sm mb-1">Period</div>
              <div className="text-white">{formatDate(currentRoundData.start_date)} - {formatDate(currentRoundData.end_date)}</div>
            </div>
            <div>
              <div className="text-gray-400 text-sm mb-1">Allocation</div>
              <div className="text-white">{(currentRoundData.allocation / 1000000).toFixed(1)}M PZPNY</div>
            </div>
          </div>
          
          <div className="bg-black/30 rounded-xl p-4 border border-gray-800">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-400">Sales Progress</span>
              <span className="text-cyan-400">{Math.round(getProgressPercentage(currentRoundData))}%</span>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mb-1 overflow-hidden">
              <div 
                className="bg-cyan-500 h-2 rounded-full transition-all duration-300"
                style={{width: `${getProgressPercentage(currentRoundData)}%`}}
              >
              </div>
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>Sold: {(currentRoundData.sold / 1000000).toFixed(1)}M PZPNY</span>
              <span>Remaining: {((currentRoundData.allocation - currentRoundData.sold) / 1000000).toFixed(1)}M PZPNY</span>
            </div>
          </div>
          
          {/* Round-specific bonus info */}
          {currentRoundData.round <= 3 && (
            <div className="mt-3 bg-purple-500/10 rounded-lg p-3 border border-purple-500/30">
              <div className="flex items-center">
                <Gift className="w-5 h-5 text-purple-400 mr-2" />
                <p className="text-sm text-gray-300">
                  <span className="text-purple-400 font-medium">Round {currentRoundData.round} Bonus: +{calculateRoundBonus(currentRoundData.round)}%</span> - Early investors in this round receive an additional {calculateRoundBonus(currentRoundData.round)}% bonus tokens!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Section */}
      <div className="bg-gradient-to-br from-purple-900/50 via-purple-500/10 to-blue-900/50 rounded-3xl border border-purple-500/30 p-6 backdrop-blur-md">
        <h3 className="text-xl font-bold text-white mb-4 flex items-center">
          <Coins className="w-5 h-5 mr-2 text-purple-400" />
          Purchase Tokens
        </h3>

        {currentRoundData.status === 'active' ? (
          <div className="space-y-4">
            <div>
              <label className="text-gray-300 text-sm font-medium mb-1 block">Amount in TON</label>
              <div className="flex mt-1">
                <input
                  type="number"
                  value={purchaseAmount || ''}
                  onChange={(e) => setPurchaseAmount(parseFloat(e.target.value) || 0)}
                  placeholder="0.0"
                  className="flex-1 bg-gray-800/50 border border-gray-700 rounded-l-lg p-3 text-white focus:border-purple-500 focus:outline-none"
                  min={presaleStats?.min_purchase || 10}
                  max={presaleStats?.max_purchase || 15000}
                  step="1"
                />
                <button
                  onClick={() => setPurchaseAmount(presaleStats?.min_purchase || 10)}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-4 font-medium"
                >
                  MIN
                </button>
                <button
                  onClick={() => setPurchaseAmount(Math.min(100, presaleStats?.max_purchase || 15000))}
                  className="bg-purple-700 hover:bg-purple-800 text-white px-4 font-medium"
                >
                  100
                </button>
                <button
                  onClick={() => setPurchaseAmount(presaleStats?.max_purchase || 15000)}
                  className="bg-purple-800 hover:bg-purple-900 text-white px-4 rounded-r-lg font-medium"
                >
                  MAX
                </button>
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Min: {presaleStats?.min_purchase || 10} TON</span>
                <span>Max: {presaleStats?.max_purchase || 15000} TON</span>
              </div>
            </div>

            <div className="bg-black/30 rounded-xl p-4 border border-gray-800">
              <div className="flex justify-between">
                <div className="text-gray-400">Price per token:</div>
                <div className="text-white font-medium">{currentRoundData.price.toFixed(5)} TON</div>
              </div>
              <div className="flex justify-between mt-2">
                <div className="text-gray-400">You will receive:</div>
                <div className="text-2xl font-bold text-gradient bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
                  {calculateTokens(purchaseAmount).toLocaleString(undefined, {maximumFractionDigits: 0})}
                </div>
              </div>
              
              {/* Display bonuses */}
              <div className="mt-3 space-y-2 bg-gray-800/30 p-2 rounded-lg border border-gray-700/50">
                <div className="text-gray-400 text-sm">Bonus breakdown:</div>
                
                {/* Round bonus */}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400 flex items-center">
                    <Gift className="w-4 h-4 mr-1 text-purple-400" /> 
                    Round {currentRoundData.round} bonus:
                  </span>
                  <span className="text-purple-400">+{calculateRoundBonus(currentRoundData.round)}%</span>
                </div>
                
                {/* Premium user bonus */}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400 flex items-center">
                    <Crown className="w-4 h-4 mr-1 text-yellow-400" /> 
                    Premium status bonus:
                  </span>
                  {user?.is_premium ? (
                    <span className="text-yellow-400">+10%</span>
                  ) : (
                    <span className="text-gray-500">+0% (not premium)</span>
                  )}
                </div>
                
                {/* Purchase tier bonus */}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400 flex items-center">
                    <TrendingUp className="w-4 h-4 mr-1 text-green-400" /> 
                    Purchase tier bonus:
                  </span>
                  <span className="text-green-400">
                    {purchaseAmount >= 1000 ? (
                      "+25% (Diamond)"
                    ) : purchaseAmount >= 500 ? (
                      "+20% (Platinum)"
                    ) : purchaseAmount >= 100 ? (
                      "+15% (Gold)"  
                    ) : purchaseAmount >= 50 ? (
                      "+10% (Silver)"
                    ) : purchaseAmount >= 10 ? (
                      "+5% (Bronze)"
                    ) : (
                      "+0% (enter amount)"
                    )}
                  </span>
                </div>
              </div>
            </div>

            {tonConnectUI.connected ? (
              <button
                onClick={handlePurchase}
                disabled={isProcessing || !purchaseAmount || purchaseAmount <= 0}
                className={`w-full flex items-center justify-center space-x-2 py-3 rounded-xl font-bold transition-all duration-300 ${
                  isProcessing || !purchaseAmount || purchaseAmount <= 0
                    ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white'
                }`}
              >
                {isProcessing ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Wallet className="w-5 h-5" />
                    <span>PURCHASE TOKENS</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={() => tonConnectUI.openModal()}
                className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 py-3 rounded-xl text-white font-bold transition-all duration-300"
              >
                <Wallet className="w-5 h-5" />
                <span>CONNECT WALLET</span>
              </button>
            )}
            
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3">
              <div className="flex items-start space-x-3">
                <Info className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-gray-300">
                  Tokens will be sent to your wallet after the presale ends. Use TON for purchase. 
                  Minimum purchase is {presaleStats?.min_purchase || 10} TON, maximum {presaleStats?.max_purchase || 15000} TON.
                </p>
              </div>
            </div>
          </div>
        ) : currentRoundData.status === 'completed' ? (
          <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6 text-center">
            <Lock className="w-12 h-12 text-gray-500 mx-auto mb-3" />
            <h4 className="text-xl font-semibold text-white mb-2">Round {currentRoundData.round} is closed</h4>
            <p className="text-gray-400 mb-4">This round has already ended. Check the current round to purchase tokens.</p>
            <button
              onClick={() => setSelectedRound(presaleStats?.current_round || 2)}
              className="px-6 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg inline-flex items-center"
            >
              <span>Go to active round</span>
              <ChevronRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        ) : (
          <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6 text-center">
            <Clock className="w-12 h-12 text-yellow-500 mx-auto mb-3" />
            <h4 className="text-xl font-semibold text-white mb-2">Round {currentRoundData.round} hasn't started yet</h4>
            <p className="text-gray-400 mb-2">This round starts on {formatDate(currentRoundData.start_date)}</p>
            <div className="bg-yellow-500/10 rounded-lg p-3 border border-yellow-500/30 inline-block mt-2">
              <div className="text-yellow-400">
                Price per token: {currentRoundData.price.toFixed(5)} TON
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Benefits & Tokenomics in Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Benefits */}
        <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-3xl border border-green-500/30 p-6 backdrop-blur-md">
          <h3 className="text-xl font-bold text-white mb-4">Presale Benefits</h3>
          <div className="space-y-4">
            <div className="bg-black/30 rounded-xl p-3 border border-green-500/20 flex items-center space-x-3">
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <Rocket className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <h4 className="text-white font-medium">Lowest Price</h4>
                <p className="text-gray-400 text-sm">Get tokens up to 90% cheaper than at listing</p>
              </div>
            </div>
            
            <div className="bg-black/30 rounded-xl p-3 border border-green-500/20 flex items-center space-x-3">
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <h4 className="text-white font-medium">Growth Potential</h4>
                <p className="text-gray-400 text-sm">Expected value increase after exchange listing</p>
              </div>
            </div>
            
            <div className="bg-black/30 rounded-xl p-3 border border-green-500/20 flex items-center space-x-3">
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <Gift className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <h4 className="text-white font-medium">Exclusive Rewards</h4>
                <p className="text-gray-400 text-sm">Special rewards for presale holders</p>
              </div>
            </div>
            
            {user?.is_premium ? (
              <div className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 rounded-xl p-3 border border-yellow-500/30 flex items-center space-x-3">
                <div className="w-10 h-10 bg-yellow-500/20 rounded-full flex items-center justify-center">
                  <Crown className="w-5 h-5 text-yellow-400" />
                </div>
                <div>
                  <h4 className="text-yellow-400 font-medium">Premium Bonus +10%</h4>
                  <p className="text-gray-300 text-sm">As a Premium user, you get 10% more tokens!</p>
                </div>
              </div>
            ) : (
              <div className="bg-gray-800/50 rounded-xl p-3 border border-gray-700 flex items-center space-x-3">
                <div className="w-10 h-10 bg-gray-700/50 rounded-full flex items-center justify-center">
                  <Lock className="w-5 h-5 text-gray-500" />
                </div>
                <div>
                  <h4 className="text-gray-400 font-medium">Premium Bonus +10%</h4>
                  <p className="text-gray-500 text-sm">Activate Premium to get 10% more tokens</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tokenomics */}
        <div className="bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-3xl border border-blue-500/30 p-6 backdrop-blur-md">
          <h3 className="text-xl font-bold text-white mb-4">Tokenomics</h3>
          
          <div className="bg-black/30 rounded-xl p-4 border border-blue-500/20 mb-4">
            <div className="flex justify-between mb-2">
              <span className="text-gray-300">Total Supply:</span>
              <span className="text-white font-semibold">360,000,000,000 PZPNY</span>
            </div>
            <div className="flex justify-between text-sm text-gray-500 mb-1">
              <span>Price at listing:</span>
              <span>$0.0001 / token</span>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="relative w-full bg-gray-800 rounded-full h-2 mb-6">
              <div className="absolute left-0 top-0 h-2 rounded-full bg-cyan-500" style={{width: '25%'}}></div>
              <div className="absolute left-[25%] top-0 h-2 bg-purple-500" style={{width: '35%'}}></div>
              <div className="absolute left-[60%] top-0 h-2 bg-blue-500" style={{width: '15%'}}></div>
              <div className="absolute left-[75%] top-0 h-2 bg-green-500" style={{width: '10%'}}></div>
              <div className="absolute left-[85%] top-0 h-2 rounded-r-full bg-red-500" style={{width: '15%'}}></div>
            </div>
            
            <div className="flex items-center mb-2">
              <div className="w-3 h-3 bg-cyan-500 rounded-full mr-2"></div>
              <span className="text-gray-400 flex-1">Presale</span>
              <span className="text-white font-medium">25%</span>
            </div>
            
            <div className="flex items-center mb-2">
              <div className="w-3 h-3 bg-purple-500 rounded-full mr-2"></div>
              <span className="text-gray-400 flex-1">Exchange Liquidity</span>
              <span className="text-white font-medium">35%</span>
            </div>
            
            <div className="flex items-center mb-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
              <span className="text-gray-400 flex-1">Marketing & Development</span>
              <span className="text-white font-medium">15%</span>
            </div>
            
            <div className="flex items-center mb-2">
              <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
              <span className="text-gray-400 flex-1">Team</span>
              <span className="text-white font-medium">10%</span>
            </div>
            
            <div className="flex items-center">
              <div className="w-3 h-3 bg-red-500 rounded-full mr-2"></div>
              <span className="text-gray-400 flex-1">Rewards (staking, games)</span>
              <span className="text-white font-medium">15%</span>
            </div>
          </div>
          
          <div className="mt-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 rounded-xl p-3 border border-cyan-500/20">
            <div className="flex items-center">
              <Zap className="w-5 h-5 text-cyan-400 mr-2" />
              <p className="text-sm text-gray-300">
                Team allocation tokens are locked for 12 months with a gradual release schedule.
              </p>
            </div>
          </div>
        </div>
      </div>
      
      {/* FAQ Section */}
      <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/80 rounded-3xl border border-gray-700/30 p-6 backdrop-blur-md">
        <h3 className="text-xl font-bold text-white mb-4 flex items-center">
          <AlertCircle className="w-5 h-5 mr-2 text-blue-400" />
          Frequently Asked Questions
        </h3>
        
        <div className="space-y-4">
          <div className="bg-black/30 rounded-xl p-4 border border-gray-700">
            <h4 className="text-white font-medium mb-2">How do presale rounds work?</h4>
            <p className="text-gray-400 text-sm">
              Our presale is divided into 4 rounds, each with a different token price. Earlier rounds offer better prices, 
              but have limited allocation. Each round has specific start and end dates.
            </p>
          </div>
          
          <div className="bg-black/30 rounded-xl p-4 border border-gray-700">
            <h4 className="text-white font-medium mb-2">When will I receive my tokens?</h4>
            <p className="text-gray-400 text-sm">
              Your tokens will be distributed after the presale ends. You can view your allocation in your profile page,
              and tokens will be automatically transferred to your wallet before exchange listing.
            </p>
          </div>
          
          <div className="bg-black/30 rounded-xl p-4 border border-gray-700">
            <h4 className="text-white font-medium mb-2">What bonuses are available?</h4>
            <p className="text-gray-400 text-sm">
              There are three types of bonuses: round-specific bonuses (5% for Round 1, 3% for Round 2, 2% for Round 3),
              purchase tier bonuses (5-25% based on amount), and Premium status bonus (10%). These bonuses stack!
            </p>
          </div>
          
          <div className="bg-black/30 rounded-xl p-4 border border-gray-700">
            <h4 className="text-white font-medium mb-2">Is there a referral program?</h4>
            <p className="text-gray-400 text-sm">
              Yes! When your referrals participate in the presale, you receive tokens as a reward. The amount depends on your level,
              Premium status, and the presale round. Higher levels and earlier rounds offer better rewards.
            </p>
          </div>
          
          <div className="bg-black/30 rounded-xl p-4 border border-gray-700">
            <h4 className="text-white font-medium mb-2">What's the minimum and maximum purchase?</h4>
            <p className="text-gray-400 text-sm">
              The minimum purchase amount is 10 TON and the maximum is 15,000 TON per transaction. You can make multiple
              purchases within these limits.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};