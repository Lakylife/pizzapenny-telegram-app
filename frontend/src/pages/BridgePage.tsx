// pages/BridgePage.tsx - Token Bridge interface mezi PZPNY a ₱
import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';

interface BridgeConfig {
  exchange_rate: number;
  bridge_fee_percentage: number;
  min_bridge_amount: number;
  max_bridge_amount: number;
  bridge_enabled: boolean;
}

interface UnifiedBalance {
  pzpny: number;
  php: number;
  total: number;
}

interface BridgeTransaction {
  id: number;
  blockchain_address: string;
  pzpny_amount: number;
  php_amount: number;
  direction: 'PZPNY_TO_PHP';
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  exchange_rate: number;
  fee_amount: number;
  created_at: string;
  completed_at?: string;
  error_message?: string;
}

const BridgePage: React.FC = () => {
  const { user } = useAuth();
  const { hasBlockchainWallet, loading: walletLoading, blockchainWallet, primaryWallet } = useBlockchainWallet();
  const [activeTab, setActiveTab] = useState<'bridge' | 'history'>('bridge');
  const [bridgeDirection] = useState<'PZPNY_TO_PHP'>('PZPNY_TO_PHP');
  const [amount, setAmount] = useState('');
  const [blockchainAddress, setBlockchainAddress] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [targetAddress, setTargetAddress] = useState('');
  
  const [balance, setBalance] = useState<UnifiedBalance>({ pzpny: 0, php: 0, total: 0 });
  const [config, setConfig] = useState<BridgeConfig | null>(null);
  const [history, setHistory] = useState<BridgeTransaction[]>([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Determine which wallet address to use - prioritize new backend wallets
  const walletAddress = primaryWallet?.wallet_address || blockchainWallet?.address;

  // Show loading state while checking blockchain wallet
  if (walletLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50 p-4">
        <div className="max-w-md mx-auto">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Token Bridge</h1>
            <p className="text-gray-600 mb-6">Loading wallet status...</p>
            <div className="bg-white rounded-xl p-6 shadow-sm">
              <div className="text-center text-gray-500">Checking your blockchain wallet status...</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Check if user has blockchain wallet
  if (!hasBlockchainWallet) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50 p-4">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Token Bridge</h1>
            <p className="text-gray-600">Convert between PZPNY and ₱</p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-gradient-to-br from-red-500 to-orange-500 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-3">Blockchain Wallet Required</h2>
              <p className="text-gray-600 text-sm mb-4">
                You need to create or import a PizzaPenny blockchain wallet first to use the Token Bridge.
              </p>
              <button
                onClick={() => window.location.href = '/wallet'}
                className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Create Blockchain Wallet
              </button>
              <p className="text-xs text-gray-500 mt-3">
                This is different from your TON wallet and required for PizzaPenny blockchain features.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  useEffect(() => {
    if (hasBlockchainWallet) {
      loadBridgeData();
    }
  }, [hasBlockchainWallet]);

  const loadBridgeData = async () => {
    try {
      setLoading(true);
      
      // Load unified balance including blockchain balance
      const balanceResponse = await fetch('/api/bridge/balance', {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (balanceResponse.ok) {
        const balanceData = await balanceResponse.json();
        
        // Also fetch blockchain balance if user has wallet
        let blockchainBalance = 0;
        
        if (walletAddress) {
          try {
            const blockchainResponse = await fetch(`https://explorer.pizzapenny.com/api/blockchain/address/${walletAddress}`);
            if (blockchainResponse.ok) {
              const blockchainData = await blockchainResponse.json();
              blockchainBalance = blockchainData.accountBalance || 0;
            }
          } catch (error) {
            console.error('Error fetching blockchain balance:', error);
          }
        }
        
        setBalance({
          pzpny: blockchainBalance,
          php: balanceData.balance?.php || user?.tokens || 0,
          total: blockchainBalance + (balanceData.balance?.php || user?.tokens || 0)
        });
      }

      // Load bridge config and stats
      const statsResponse = await fetch('/api/bridge/stats', {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        setConfig(statsData.config);
      }

      // Load bridge history
      const historyResponse = await fetch('/api/bridge/history?limit=20', {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        const bridges = historyData.bridges || [];
        // Filter out old failed transactions - only show successful or recent attempts
        const filteredBridges = bridges.filter((bridge: any) => {
          if (bridge.status === 'COMPLETED') return true;
          if (bridge.status === 'PENDING') return true;
          if (bridge.status === 'FAILED') {
            // Only show failed transactions from last 2 hours
            const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
            return new Date(bridge.created_at) > twoHoursAgo;
          }
          return false;
        });
        setHistory(filteredBridges);
      }

    } catch (error) {
      console.error('Error loading bridge data:', error);
      setError('Failed to load bridge data');
    } finally {
      setLoading(false);
    }
  };

  const calculateBridgeAmounts = (inputAmount: number) => {
    if (!config || !inputAmount) return { finalAmount: 0, fee: 0 };
    
    const fee = inputAmount * (config.bridge_fee_percentage / 100);
    let finalAmount = inputAmount - fee;
    
    if (bridgeDirection === 'PZPNY_TO_PHP') {
      finalAmount = finalAmount * config.exchange_rate;
    } else {
      finalAmount = finalAmount / config.exchange_rate;
    }
    
    return { finalAmount, fee };
  };

  const handleBridge = async () => {
    if (!amount || !config) return;
    
    const numAmount = parseFloat(amount);
    if (numAmount < config.min_bridge_amount || numAmount > config.max_bridge_amount) {
      setError(`Amount must be between ${config.min_bridge_amount} and ${config.max_bridge_amount}`);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const endpoint = bridgeDirection === 'PZPNY_TO_PHP' ? '/api/bridge/pzpny-to-php' : '/api/bridge/php-to-pzpny';
      
      const requestBody = bridgeDirection === 'PZPNY_TO_PHP' 
        ? { amount: numAmount, blockchain_private_key: privateKey }
        : { amount: numAmount, target_blockchain_address: targetAddress };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      const data = await response.json();
      
      if (data.success) {
        setAmount('');
        setPrivateKey('');
        setTargetAddress('');
        await loadBridgeData(); // Refresh data
        alert(`Bridge successful! Transaction ID: ${data.bridge_id}`);
      } else {
        setError(data.message || 'Bridge operation failed');
      }

    } catch (error) {
      console.error('Bridge error:', error);
      setError('Network error during bridge operation');
    } finally {
      setLoading(false);
    }
  };

  const { finalAmount, fee } = calculateBridgeAmounts(parseFloat(amount) || 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50 p-4">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Token Bridge</h1>
          <p className="text-gray-600">Convert between PZPNY and ₱</p>
        </div>

        {/* Balance Card */}
        <div className="bg-white rounded-xl p-4 mb-6 shadow-sm">
          <div className="text-center">
            <div className="text-sm text-gray-500 mb-1">Total Balance</div>
            <div className="text-2xl font-bold text-gray-900">{balance.total.toFixed(2)}</div>
            <div className="flex justify-between mt-3 text-sm">
              <div>
                <div className="text-gray-500">PZPNY</div>
                <div className="font-semibold">{balance.pzpny.toFixed(8)}</div>
              </div>
              <div>
                <div className="text-gray-500">₱</div>
                <div className="font-semibold">{balance.php.toFixed(2)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
          <button
            onClick={() => setActiveTab('bridge')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              activeTab === 'bridge'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-gray-600'
            }`}
          >
            Bridge
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              activeTab === 'history'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-gray-600'
            }`}
          >
            History
          </button>
        </div>

        {activeTab === 'bridge' && (
          <div className="bg-white rounded-xl p-6 shadow-sm">
            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                {error}
              </div>
            )}

            {!config?.bridge_enabled && (
              <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4">
                Bridge system is currently disabled
              </div>
            )}

            {/* Direction Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bridge Direction
              </label>
              <div className="bg-gray-100 rounded-lg p-1">
                <div className="bg-white text-orange-600 shadow-sm py-2 px-4 rounded-md text-sm font-medium text-center">
                  PZPNY → ₱ (One-way only)
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Bridge conversion is one-way only: PZPNY tokens to ₱ blockchain tokens
              </p>
            </div>

            {/* Amount Input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount to Bridge
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Min: ${config?.min_bridge_amount || 0}`}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {/* Additional Fields Based on Direction */}
            {bridgeDirection === 'PZPNY_TO_PHP' ? (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Blockchain Private Key
                </label>
                <input
                  type="password"
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  placeholder="Enter your PZPNY wallet private key"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Required to sign the burn transaction
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target PZPNY Address
                </label>
                <input
                  type="text"
                  value={targetAddress}
                  onChange={(e) => setTargetAddress(e.target.value)}
                  placeholder="Enter PZPNY blockchain address"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            )}

            {/* Bridge Details */}
            {amount && config && (
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <div className="text-sm text-gray-600 space-y-2">
                  <div className="flex justify-between">
                    <span>Bridge Fee ({config.bridge_fee_percentage}%):</span>
                    <span>{fee.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Exchange Rate:</span>
                    <span>1 PZPNY = {config.exchange_rate} ₱</span>
                  </div>
                  <div className="flex justify-between font-semibold text-gray-900">
                    <span>You will receive:</span>
                    <span>
                      {finalAmount.toFixed(bridgeDirection === 'PZPNY_TO_PHP' ? 2 : 8)} {' '}
                      {bridgeDirection === 'PZPNY_TO_PHP' ? '₱' : 'PZPNY'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Bridge Button */}
            <button
              onClick={handleBridge}
              disabled={loading || !config?.bridge_enabled || !amount}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Processing...' : 'Bridge Tokens'}
            </button>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">Bridge History</h2>
              {history.length > 4 && (
                <button
                  onClick={() => setShowAllHistory(!showAllHistory)}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  {showAllHistory ? 'Show Less' : `View All (${history.length})`}
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                No recent bridge transactions
              </div>
            ) : (
              <div className="space-y-3">
                {(showAllHistory ? history : history.slice(0, 4)).map((bridge) => (
                  <div key={bridge.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="text-sm font-medium">
                        {bridge.direction === 'PZPNY_TO_PHP' ? 'PZPNY → ₱' : '₱ → PZPNY'}
                      </div>
                      <div className={`text-xs px-2 py-1 rounded ${
                        bridge.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                        bridge.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {bridge.status}
                      </div>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div>Amount: {bridge.direction === 'GAME_TO_BLOCKCHAIN' 
                        ? `${typeof bridge.php_amount === 'number' ? bridge.php_amount.toFixed(2) : parseFloat(bridge.php_amount || '0').toFixed(2)} PZPNY → ${typeof bridge.pzpny_amount === 'number' ? bridge.pzpny_amount.toFixed(8) : parseFloat(bridge.pzpny_amount || '0').toFixed(8)} ₱`
                        : `${typeof bridge.pzpny_amount === 'number' ? bridge.pzpny_amount.toFixed(8) : parseFloat(bridge.pzpny_amount || '0').toFixed(8)} PZPNY → ${typeof bridge.php_amount === 'number' ? bridge.php_amount.toFixed(2) : parseFloat(bridge.php_amount || '0').toFixed(2)} ₱`
                      }</div>
                      <div>Fee: {typeof bridge.fee_amount === 'number' ? bridge.fee_amount.toFixed(6) : parseFloat(bridge.fee_amount || '0').toFixed(6)}</div>
                      <div>Date: {new Date(bridge.created_at).toLocaleDateString()}</div>
                      {bridge.error_message && (
                        <div className="text-red-600 text-xs">{bridge.error_message}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BridgePage;