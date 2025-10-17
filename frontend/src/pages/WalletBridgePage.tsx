// frontend/src/pages/WalletBridgePage.tsx - PZPNY to Blockchain Bridge
import React, { useState, useEffect } from 'react';
import { ArrowLeftRight, AlertCircle, Loader2, Coins, Plus, ExternalLink, Clock, CheckCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../utils/api';
import toast from 'react-hot-toast';

export const WalletBridgePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { hasBlockchainWallet, blockchainWallet, primaryWallet, loading: walletLoading } = useBlockchainWallet();
  const [amount, setAmount] = useState('');
  const [converting, setConverting] = useState(false);
  const [dynamicFee, setDynamicFee] = useState(1); // Default to 1 ₱
  const queryClient = useQueryClient();
  
  // Get user's game token balance
  const gameBalance = user?.tokens || 0;
  
  // Determine which wallet address to use - prioritize new backend wallets
  const walletAddress = primaryWallet?.wallet_address || blockchainWallet?.address;

  // Get bridge history
  const [showAllHistory, setShowAllHistory] = useState(false);

  const { data: bridgeHistory = [], refetch: refetchBridgeHistory } = useQuery({
    queryKey: ['bridge-history'],
    queryFn: async () => {
      try {
        const response = await api.get('/bridge/history');
        const bridges = response.data.bridges || [];
        // Filter out old failed transactions - only show successful or recent attempts
        return bridges.filter((bridge: any) => {
          if (bridge.status === 'COMPLETED') return true;
          if (bridge.status === 'PENDING') return true;
          if (bridge.status === 'FAILED') {
            // Only show failed transactions from last 2 hours
            const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
            return new Date(bridge.created_at) > twoHoursAgo;
          }
          return false;
        });
      } catch (error) {
        console.error('Error fetching bridge history:', error);
        return [];
      }
    },
    enabled: !!user,
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  // Get pending blockchain transactions
  const { data: pendingTransactions = [] } = useQuery({
    queryKey: ['pending-transactions', walletAddress],
    queryFn: async () => {
      try {
        // Get pending transactions through backend proxy
        const response = await api.get('/blockchain/pending-transactions', {
          params: { address: walletAddress }
        });
        const data = response.data;
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Error fetching pending transactions:', error);
        return [];
      }
    },
    enabled: !!walletAddress,
    refetchInterval: 10000 // Refresh every 10 seconds
  });
  
  // Get blockchain wallet balance
  const { data: blockchainBalance, refetch: refetchBlockchainBalance } = useQuery({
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

  // Fetch dynamic fee when amount or address changes
  useEffect(() => {
    const fetchDynamicFee = async () => {
      if (!amount || !walletAddress || parseFloat(amount) <= 0) {
        setDynamicFee(1); // Reset to default
        return;
      }

      try {
        const response = await api.post('/bridge/calculate-fee', {
          amount: parseFloat(amount),
          direction: 'GAME_TO_BLOCKCHAIN',
          from_address: 'game_bridge',
          to_address: walletAddress
        });

        if (response.data && response.data.success) {
          setDynamicFee(Math.max(0.05, response.data.total_fee || response.data.blockchain_fee || 1));
        } else {
          setDynamicFee(1); // Fallback to default
        }
      } catch (error) {
        console.error('Error fetching dynamic fee:', error);
        setDynamicFee(1); // Fallback to default
      }
    };

    // Debounce the fee calculation
    const timeoutId = setTimeout(fetchDynamicFee, 500);
    return () => clearTimeout(timeoutId);
  }, [amount, walletAddress]);
  
  // Show loading state while checking blockchain wallet
  if (walletLoading) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-gray-800/50 border border-gray-600/30 rounded-2xl p-6">
            <Loader2 className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
            <h2 className="text-xl font-bold text-white mb-2">Loading Bridge</h2>
            <p className="text-gray-400">
              Checking your wallet status...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Require blockchain wallet
  if (!hasBlockchainWallet) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-gray-800/50 border border-gray-600/30 rounded-2xl p-6">
            <AlertCircle className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Blockchain Wallet Required</h2>
            <p className="text-gray-400 mb-4">
              You need to create or import a blockchain wallet to use the bridge.
            </p>
            <a
              href="/wallet"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              <Coins className="w-4 h-4 mr-2" />
              Setup Wallet
            </a>
          </div>
        </div>
      </div>
    );
  }

  const handleConvert = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    const convertAmount = parseFloat(amount);
    
    // Check balance
    if (convertAmount > gameBalance) {
      toast.error('Insufficient game token balance');
      return;
    }

    setConverting(true);
    
    // Show progress toast
    const progressToast = toast.loading('Processing bridge operation...', {
      duration: Infinity
    });
    
    try {
      // Convert game PZPNY to blockchain PZPNY
      const response = await api.post('/bridge/game-to-blockchain', {
        amount: convertAmount,
        blockchain_address: walletAddress
      });
      
      // Dismiss progress toast
      toast.dismiss(progressToast);
      
      if (response.data.success) {
        const bridgedAmount = Math.max(0, convertAmount - dynamicFee);
        const transactionHash = response.data.transaction_hash;
        
        // Show success message with transaction details
        toast.success(
          `Successfully bridged ${convertAmount} PZPNY to ${bridgedAmount.toFixed(2)} ₱ (Mining fee: ${dynamicFee.toFixed(4)} ₱)!`,
          { duration: 8000 }
        );
        
        // Clear form
        setAmount('');
        
        // Refresh balances immediately
        await refreshUser(); // Refresh game balance
        await refetchBlockchainBalance(); // Refresh blockchain balance
        await refetchBridgeHistory(); // Refresh bridge history
        
        // Show transaction link
        if (transactionHash) {
          setTimeout(() => {
            toast((t) => (
              <div className="text-sm">
                <p className="font-medium mb-2">Transaction completed!</p>
                <button
                  onClick={() => {
                    window.open(`https://explorer.pizzapenny.com/tx/${transactionHash}`, '_blank');
                    toast.dismiss(t.id);
                  }}
                  className="bg-blue-600 text-white px-3 py-1 rounded text-xs flex items-center gap-1"
                >
                  View on Explorer
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            ), { duration: 10000 });
          }, 2000);
        }
      } else {
        toast.error(response.data.message || 'Bridge failed');
      }
    } catch (error: any) {
      // Dismiss progress toast on error
      toast.dismiss(progressToast);
      console.error('Bridge error:', error);
      toast.error(error.response?.data?.message || 'Bridge operation failed');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="p-4 max-w-md mx-auto">
      {/* Simple Header */}
      <div className="text-center mb-6">
        <div className="w-16 h-16 mx-auto bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center mb-3">
          <ArrowLeftRight className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-blue-400 text-xl font-bold">Token Bridge</h1>
        <p className="text-gray-400">Convert game PZPNY to blockchain ₱</p>
      </div>

      {/* Balance Display */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="bg-gray-800/50 border border-gray-600/30 rounded-xl p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-1">Game Balance</h3>
          <p className="text-white text-lg font-bold">{gameBalance.toLocaleString()} PZPNY</p>
        </div>
        <div className="bg-gray-800/50 border border-gray-600/30 rounded-xl p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-1">Blockchain Balance</h3>
          <p className="text-white text-lg font-bold">{(blockchainBalance || 0).toLocaleString()} ₱</p>
        </div>
      </div>

      {/* Blockchain Explorer Link */}
      <div className="mb-6">
        <button
          onClick={() => window.open(`https://explorer.pizzapenny.com/address/${walletAddress}`, '_blank')}
          className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
          disabled={!walletAddress}
        >
          <ExternalLink className="w-5 h-5" />
          View on Blockchain Explorer
        </button>
        <p className="text-gray-400 text-xs text-center mt-2">
          View your wallet, transactions, and mining activity on the blockchain
        </p>
      </div>

      {/* Conversion Form */}
      <div className="space-y-4">
        {/* From Section */}
        <div>
          <label htmlFor="bridge-amount" className="text-white text-sm font-medium mb-1 block">
            Amount to Convert
          </label>
          <div className="flex">
            <input
              id="bridge-amount"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 bg-gray-800/80 text-white rounded-l-lg p-3 border border-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50"
              placeholder="Enter amount"
              min="1"
              max={gameBalance}
              autoComplete="off"
            />
            <div className="flex flex-row">
              <button
                type="button"
                onClick={() => setAmount(Math.floor(gameBalance * 0.1).toString())}
                className="bg-gradient-to-r from-blue-500/80 to-blue-600/80 hover:from-blue-500 hover:to-blue-600 text-white px-3 py-2 font-medium transition-colors"
              >
                10%
              </button>
              <button
                type="button"
                onClick={() => setAmount(Math.floor(gameBalance * 0.5).toString())}
                className="bg-gradient-to-r from-blue-600/80 to-blue-700/80 hover:from-blue-600 hover:to-blue-700 text-white px-3 py-2 font-medium transition-colors"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() => setAmount(gameBalance.toString())}
                className="bg-gradient-to-r from-blue-700/80 to-blue-800/80 hover:from-blue-700 hover:to-blue-800 text-white px-3 py-2 rounded-r-lg font-medium transition-colors"
              >
                MAX
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Available: {gameBalance.toLocaleString()} PZPNY
          </p>
        </div>

        {/* Arrow */}
        <div className="flex justify-center py-2">
          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
            <ArrowLeftRight className="w-5 h-5 text-white" />
          </div>
        </div>

        {/* To Section */}
        <div>
          <label className="text-white text-sm font-medium mb-1 block">
            You will receive
          </label>
          <div className="flex items-center">
            <div className="flex-1 bg-gray-800/80 border border-gray-600 rounded-lg p-3">
              <div className="text-white text-lg font-mono">
                {Math.max(0, (parseFloat(amount) || 0) - dynamicFee).toFixed(2)} ₱
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Conversion rate: 1:1 + mining fee
          </p>
        </div>
      </div>

      {/* Summary Card */}
      <div className="bg-gray-800/50 rounded-2xl p-4 border border-blue-500/30 mt-4">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">Converting:</span>
            <span className="text-white">{(parseInt(amount) || 0).toLocaleString()} PZPNY</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">You receive:</span>
            <span className="text-green-400 font-bold">{Math.max(0, (parseFloat(amount) || 0) - dynamicFee).toFixed(2)} ₱</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Mining Fee:</span>
            <span className="text-orange-400">{dynamicFee.toFixed(4)} ₱</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Rate:</span>
            <span className="text-blue-400">1:1 + fee</span>
          </div>
        </div>
      </div>

      {/* Convert Button */}
      <button
        type="button"
        onClick={handleConvert}
        disabled={converting || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > gameBalance}
        className={`w-full font-bold py-4 rounded-xl transition-colors duration-200 mt-4 ${
          amount && parseFloat(amount) > 0 && parseFloat(amount) <= gameBalance && !converting
            ? 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-lg hover:shadow-xl'
            : 'bg-gray-700 text-gray-400 cursor-not-allowed'
        }`}
      >
        {converting ? (
          <span className="flex items-center justify-center">
            <Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" />
            Converting...
          </span>
        ) : (
          <span className="flex items-center justify-center">
            <ArrowLeftRight className="w-5 h-5 mr-2" />
            Convert to Blockchain
          </span>
        )}
      </button>

      {/* Info Card */}
      <div className="bg-yellow-600/10 border border-yellow-600/20 rounded-2xl p-4 mt-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-yellow-200">
            <p className="font-semibold mb-1">Bridge Information</p>
            <ul className="text-xs space-y-1 text-yellow-300">
              <li>• Conversion rate: 1 Game PZPNY = 1 Blockchain ₱ - dynamic mining fee</li>
              <li>• Mining fee: Dynamic fee based on network load (min 0.05 ₱)</li>
              <li>• One-way conversion only (Game → Blockchain)</li>
              <li>• Converted tokens appear in blockchain wallet</li>
              <li>• Process is irreversible and requires mining</li>
              <li>• Use blockchain ₱ for mining and transactions</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bridge History & Pending Transactions */}
      {(bridgeHistory.length > 0 || pendingTransactions.length > 0) && (
        <div className="mt-6">
          <h3 className="text-white text-lg font-bold mb-4">Transaction Status</h3>
          
          {/* Pending Transactions */}
          {pendingTransactions.length > 0 && (
            <div className="mb-4">
              <h4 className="text-yellow-400 text-sm font-semibold mb-2 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Pending Blockchain Transactions ({pendingTransactions.length})
              </h4>
              <div className="space-y-2">
                {pendingTransactions.slice(0, 3).map((tx: any) => (
                  <div key={tx.id} className="bg-yellow-600/10 border border-yellow-600/20 rounded-xl p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="text-yellow-200 text-sm font-medium">
                          {typeof tx.amount === 'number' ? tx.amount.toFixed(2) : '0.00'} ₱
                        </p>
                        <p className="text-yellow-300/70 text-xs font-mono">
                          {tx.id?.substring(0, 16)}...
                        </p>
                        <p className="text-yellow-300/50 text-xs">
                          {new Date(tx.timestamp).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></div>
                          <span className="text-yellow-400 text-xs">Mining</span>
                        </div>
                        <button
                          onClick={() => window.open(`https://explorer.pizzapenny.com/tx/${tx.id}`, '_blank')}
                          className="text-yellow-400 hover:text-yellow-300"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Bridge History */}
          {bridgeHistory.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-green-400 text-sm font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Recent Bridge Operations
                </h4>
                {bridgeHistory.length > 4 && (
                  <button
                    onClick={() => setShowAllHistory(!showAllHistory)}
                    className="text-blue-400 hover:text-blue-300 text-xs font-medium"
                  >
                    {showAllHistory ? 'Show Less' : `View All (${bridgeHistory.length})`}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {(showAllHistory ? bridgeHistory : bridgeHistory.slice(0, 4)).map((bridge: any) => (
                  <div key={bridge.id} className="bg-green-600/10 border border-green-600/20 rounded-xl p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="text-green-200 text-sm font-medium">
                          {bridge.direction === 'GAME_TO_BLOCKCHAIN' 
                            ? `${typeof bridge.php_amount === 'number' ? bridge.php_amount.toFixed(2) : '0.00'} PZPNY → ${typeof bridge.pzpny_amount === 'number' ? bridge.pzpny_amount.toFixed(2) : '0.00'} ₱`
                            : `${typeof bridge.pzpny_amount === 'number' ? bridge.pzpny_amount.toFixed(2) : '0.00'} PZPNY → ${typeof bridge.php_amount === 'number' ? bridge.php_amount.toFixed(2) : '0.00'} ₱`
                          }
                        </p>
                        <p className="text-green-300/70 text-xs">
                          Status: {bridge.status}
                        </p>
                        <p className="text-green-300/50 text-xs">
                          {new Date(bridge.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <div className={`w-2 h-2 rounded-full ${
                            bridge.status === 'COMPLETED' ? 'bg-green-400' :
                            bridge.status === 'FAILED' ? 'bg-red-400' :
                            bridge.status === 'PENDING' ? 'bg-yellow-400 animate-pulse' :
                            'bg-gray-400'
                          }`}></div>
                          <span className={`text-xs ${
                            bridge.status === 'COMPLETED' ? 'text-green-400' :
                            bridge.status === 'FAILED' ? 'text-red-400' :
                            'text-yellow-400'
                          }`}>
                            {bridge.status === 'COMPLETED' ? 'Done' : 
                             bridge.status === 'FAILED' ? 'Failed' : 
                             bridge.status === 'PENDING' ? 'Processing' : 
                             bridge.status}
                          </span>
                        </div>
                        {bridge.bridge_tx_hash && (
                          <button
                            onClick={() => window.open(`https://explorer.pizzapenny.com/tx/${bridge.bridge_tx_hash}`, '_blank')}
                            className="text-green-400 hover:text-green-300"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WalletBridgePage;