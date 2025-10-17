// frontend/src/pages/WalletPage.tsx - Custom blockchain wallet page with multi-wallet support
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Coins, Shield, Plus, Download, 
  Eye, EyeOff, Copy, RefreshCw, AlertCircle,
  ArrowRightLeft, Cpu, History, Wallet2, Send, QrCode, Settings, Star
} from 'lucide-react';
import toast from 'react-hot-toast';
import { SlideUpModal } from '../components/modals/SlideUpModal';
import { QRCodeModal } from '../components/modals/QRCodeModal';
import { WalletManager } from '../components/WalletManager';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';

interface BlockchainWalletData {
  address: string;
  publicKey: string;
  balance: number;
  mnemonic?: string;
  apiSecret: string;
  minerID: string;
  encryptedPrivateKey?: string;
  encryptedMnemonic?: string;
}

interface Transaction {
  txId: string;
  type: 'send' | 'receive' | 'mining';
  amount: number;
  fromAddress?: string;
  toAddress?: string;
  timestamp: string;
  status: 'confirmed' | 'pending';
  blockHeight?: number;
}

export const WalletPage: React.FC = () => {
  const { user } = useAuth();
  const { hasBlockchainWallet, loading: walletLoading, wallets, primaryWallet, walletsCount } = useBlockchainWallet();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState<string | null>(null);
  
  const [showBalance, setShowBalance] = useState(true);
  const [mnemonic, setMnemonic] = useState('');
  const [mnemonicOrKey, setMnemonicOrKey] = useState('');
  const [showWalletManager, setShowWalletManager] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrData, setQrData] = useState('');
  const [mnemonicVerification, setMnemonicVerification] = useState<{
    words: string[];
    positions: number[];
    userInputs: string[];
    isValid: boolean;
  }>({
    words: [],
    positions: [],
    userInputs: [],
    isValid: false
  });

  // Fetch blockchain wallet data from actual blockchain
  const { data: blockchainWallet, isLoading: balanceLoading } = useQuery({
    queryKey: ['blockchain-wallet', primaryWallet?.blockchain_address || primaryWallet?.wallet_address],
    queryFn: async () => {
      if (!hasBlockchainWallet || (!primaryWallet?.blockchain_address && !primaryWallet?.wallet_address)) return null;
      
      try {
        // Get real balance from blockchain API
        const walletAddress = primaryWallet.blockchain_address || primaryWallet.wallet_address;
        const response = await fetch(`/api/blockchain/address/${walletAddress}`);
        const blockchainData = await response.json();
        
        return {
          address: walletAddress,
          publicKey: primaryWallet.public_key,
          apiSecret: primaryWallet.api_secret,
          minerID: primaryWallet.miner_id,
          balance: blockchainData.accountBalance || 0
        };
      } catch (error) {
        console.error('Error fetching blockchain balance:', error);
        // Fallback to database balance
        return {
          address: primaryWallet.blockchain_address || primaryWallet.wallet_address,
          publicKey: primaryWallet.public_key,
          apiSecret: primaryWallet.api_secret,
          minerID: primaryWallet.miner_id,
          balance: primaryWallet.balance || 0
        };
      }
    },
    enabled: !!user && !walletLoading && hasBlockchainWallet && !!(primaryWallet?.blockchain_address || primaryWallet?.wallet_address),
    retry: 1,
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Get recent transactions
  const { data: transactions = [] } = useQuery({
    queryKey: ['blockchain-transactions', blockchainWallet?.address],
    queryFn: async () => {
      if (!blockchainWallet?.address) return [];
      
      try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`/api/blockchain/address/${blockchainWallet.address}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        if (response.ok) {
          const data = await response.json();
          return data.transactionHistory || data.transactions || [];
        }
        return [];
      } catch (error) {
        console.log('Transaction fetch error:', error);
        return [];
      }
    },
    enabled: !!blockchainWallet?.address && !balanceLoading,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  // Create blockchain wallet mutation
  const createWalletMutation = useMutation({
    mutationFn: async (data: { passphrase: string }) => {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/wallet/blockchain/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          passphrase: data.passphrase
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create wallet');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast.success('Blockchain wallet created successfully!');
      setMnemonic(data.mnemonic);
      
      // Initialize verification and show mnemonic modal
      initializeMnemonicVerification(data.mnemonic);
      setShowModal('show-mnemonic');
    },
    onError: (error: any) => {
      console.error('Error creating wallet:', error);
      
      if (error.message?.includes('Too many requests') || error.message?.includes('temporarily busy')) {
        toast.error('Blockchain service is busy. Please wait a moment and try again.', {
          duration: 6000
        });
      } else {
        toast.error(error.message || 'Failed to create wallet');
      }
    },
  });

  // Import blockchain wallet mutation
  const importWalletMutation = useMutation({
    mutationFn: async (data: { address: string; passphrase: string }) => {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/wallet/blockchain/retrieve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...data
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to import wallet');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast.success('Blockchain wallet imported successfully!');
      
      setShowModal(null);
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets'] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
      // No reload needed - React Query will handle updates
    },
    onError: (error: any) => {
      console.error('Error importing wallet:', error);
      
      if (error.message?.includes('Too many requests') || error.message?.includes('temporarily busy')) {
        toast.error('Blockchain service is busy. Please wait a moment and try again.', {
          duration: 6000
        });
      } else if (error.message?.includes('Wallet not found') || error.message?.includes('not found')) {
        toast.error('Wallet not found. Please check your mnemonic phrase or private key.', {
          duration: 5000
        });
      } else {
        toast.error(error.message || 'Failed to import wallet');
      }
    },
  });

  // Sync wallet balances mutation
  const syncBalancesMutation = useMutation({
    mutationFn: async () => {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/wallet/blockchain/sync-balances', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to sync wallet balances');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast.success(`Synced balances for ${data.updated} wallets!`);
      // Refresh wallet data
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets'] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-transactions'] });
    },
    onError: (error: any) => {
      console.error('Error syncing balances:', error);
      toast.error(error.message || 'Failed to sync wallet balances');
    },
  });

  const handleCreateWallet = () => {
    // Use default password for wallet creation
    createWalletMutation.mutate({ passphrase: 'Phasepassword' });
  };

  const handleImportWallet = () => {
    if (!mnemonicOrKey) {
      toast.error('Please enter mnemonic phrase or private key');
      return;
    }
    // Use mnemonic/private key with default password
    importWalletMutation.mutate({ address: mnemonicOrKey, passphrase: 'Phasepassword' });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  // Initialize mnemonic verification
  const initializeMnemonicVerification = (mnemonicPhrase: string) => {
    const words = mnemonicPhrase.split(' ');
    const positions = [];
    
    // Select 3 random positions
    while (positions.length < 3) {
      const randomPos = Math.floor(Math.random() * words.length);
      if (!positions.includes(randomPos)) {
        positions.push(randomPos);
      }
    }
    
    positions.sort((a, b) => a - b);
    
    setMnemonicVerification({
      words,
      positions,
      userInputs: ['', '', ''],
      isValid: false
    });
  };

  // Handle verification input change
  const handleVerificationInputChange = (index: number, value: string) => {
    const newInputs = [...mnemonicVerification.userInputs];
    newInputs[index] = value.toLowerCase().trim();
    
    // Check if all inputs are correct
    const isValid = mnemonicVerification.positions.every((pos, idx) => 
      newInputs[idx] === mnemonicVerification.words[pos].toLowerCase()
    );
    
    setMnemonicVerification(prev => ({
      ...prev,
      userInputs: newInputs,
      isValid
    }));
  };

  // Complete wallet creation after verification
  const completeMnemonicVerification = () => {
    if (!mnemonicVerification.isValid) {
      toast.error('Please verify all words correctly!');
      return;
    }
    
    setShowModal(null);
    setMnemonic('');
    setMnemonicVerification({
      words: [],
      positions: [],
      userInputs: [],
      isValid: false
    });
    
    toast.success('Wallet created successfully and verified!');
    // Refresh data
    queryClient.invalidateQueries({ queryKey: ['blockchain-wallets'] });
    queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
  };

  // Loading state
  if (walletLoading) {
    console.log('[DEBUG] Showing loading state, walletLoading:', walletLoading);
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-gray-800/50 border border-gray-600/30 rounded-2xl p-6">
            <RefreshCw className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
            <h2 className="text-xl font-bold text-white mb-2">Loading Wallet</h2>
            <p className="text-gray-400">
              Checking your blockchain wallet status...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // No wallet state
  if (!hasBlockchainWallet) {
    console.log('[DEBUG] Showing create wallet UI, hasBlockchainWallet:', hasBlockchainWallet);
    return (
      <div className="p-4">
        <div className="max-w-md mx-auto">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center w-16 h-16 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full mx-auto mb-4">
              <Coins className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Blockchain Wallet</h1>
            <p className="text-gray-400">Create or import your ₱ blockchain wallet</p>
          </div>

          {/* Action Cards */}
          <div className="space-y-4">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('[DEBUG] Create wallet button clicked');
                console.log('[DEBUG] Current showModal state:', showModal);
                setShowModal('create');
                console.log('[DEBUG] showModal set to create');
              }}
              type="button"
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl p-6 transition-all duration-200 shadow-lg"
              style={{ pointerEvents: 'auto', touchAction: 'manipulation' }}
            >
              <Plus className="w-8 h-8 mx-auto mb-3" />
              <h3 className="text-lg font-bold mb-2">Create New Wallet</h3>
              <p className="text-green-100 text-sm">Generate a new blockchain wallet instantly - no password needed</p>
            </button>

            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('[DEBUG] Import wallet button clicked');
                console.log('[DEBUG] Current showModal state:', showModal);
                setShowModal('import');
                console.log('[DEBUG] showModal set to import');
              }}
              type="button"
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl p-6 transition-all duration-200 shadow-lg"
              style={{ pointerEvents: 'auto', touchAction: 'manipulation' }}
            >
              <Download className="w-8 h-8 mx-auto mb-3" />
              <h3 className="text-lg font-bold mb-2">Import Existing Wallet</h3>
              <p className="text-blue-100 text-sm">Import using mnemonic phrase or private key</p>
            </button>
          </div>

          {/* Info */}
          <div className="mt-6 bg-gray-800/50 border border-gray-600/30 rounded-xl p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="text-white font-medium mb-1">About ₱ Blockchain</h4>
                <p className="text-gray-400 text-sm">
                  Your ₱ blockchain wallet manages native ₱ tokens, mining rewards, and bridge functionality. 
                  This connects to our custom blockchain network.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Create Wallet Modal */}
        {console.log('[DEBUG] Rendering Create Modal (no wallet) - showModal:', showModal, 'isOpen:', showModal === 'create')}
        <SlideUpModal
          isOpen={showModal === 'create'}
          onClose={() => {
            console.log('[DEBUG] Create modal closed');
            setShowModal(null);
          }}
          title="Create New Wallet"
        >
          <div className="p-6 space-y-4">
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-center space-x-2 mb-2">
                <Shield className="w-5 h-5 text-blue-400" />
                <span className="text-blue-400 font-medium">No Password Required</span>
              </div>
              <p className="text-blue-300 text-sm">
                Your wallet will be created with a default password. You can change it later in Settings.
              </p>
            </div>
            <button
              onClick={handleCreateWallet}
              disabled={createWalletMutation.isPending}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-medium py-3 rounded-lg transition-colors duration-200"
            >
              {createWalletMutation.isPending ? (
                <RefreshCw className="w-5 h-5 animate-spin mx-auto" />
              ) : (
                'Create New Wallet'
              )}
            </button>
          </div>
        </SlideUpModal>

        {/* Import Wallet Modal */}
        {console.log('[DEBUG] Rendering Import Modal (no wallet) - showModal:', showModal, 'isOpen:', showModal === 'import')}
        <SlideUpModal
          isOpen={showModal === 'import'}
          onClose={() => {
            console.log('[DEBUG] Import modal closed');
            setShowModal(null);
            setMnemonicOrKey('');
          }}
          title="Import Existing Wallet"
        >
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Mnemonic Phrase or Private Key
              </label>
              <textarea
                value={mnemonicOrKey}
                onChange={(e) => setMnemonicOrKey(e.target.value)}
                placeholder="Enter your 12/24-word mnemonic phrase or private key"
                rows={4}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 resize-none"
                style={{
                  WebkitUserSelect: 'text',
                  userSelect: 'text',
                  WebkitTouchCallout: 'default',
                  WebkitAppearance: 'none'
                }}
                autoComplete="off"
                spellCheck="false"
                onContextMenu={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
              />
            </div>
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Shield className="w-5 h-5 text-blue-400" />
                <span className="text-blue-400 font-medium">No Password Required</span>
              </div>
              <p className="text-blue-300 text-sm">
                Default password will be used. You can change it later in Settings.
              </p>
            </div>
            <button
              onClick={handleImportWallet}
              disabled={importWalletMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-medium py-3 rounded-lg transition-colors duration-200"
            >
              {importWalletMutation.isPending ? (
                <RefreshCw className="w-5 h-5 animate-spin mx-auto" />
              ) : (
                'Import Existing Wallet'
              )}
            </button>
          </div>
        </SlideUpModal>

        {/* Show Mnemonic Modal - No Wallet State */}
        <SlideUpModal
          isOpen={showModal === 'show-mnemonic'}
          onClose={() => setShowModal('verify-mnemonic')}
          title="Your Seed Phrase"
        >
          <div className="p-6">
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-center space-x-2 mb-2">
                <Shield className="w-5 h-5 text-red-400" />
                <span className="text-red-400 font-medium">Important!</span>
              </div>
              <p className="text-red-300 text-sm">
                Save this seed phrase securely. You'll need it to recover your wallet.
              </p>
            </div>
            
            {mnemonic && (
              <div className="bg-gray-800 border border-gray-600 rounded-lg p-4 mb-4">
                <div className="grid grid-cols-3 gap-2 text-center">
                  {mnemonic.split(' ').map((word, index) => (
                    <span key={index} className="bg-gray-700 text-white px-2 py-1 rounded text-sm">
                      {index + 1}. {word}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => copyToClipboard(mnemonic, 'Seed phrase')}
                  className="w-full mt-4 bg-gray-700 hover:bg-gray-600 text-white py-2 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy Seed Phrase</span>
                </button>
              </div>
            )}
            
            <button
              onClick={() => setShowModal('verify-mnemonic')}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg transition-colors duration-200"
            >
              I've Saved It Securely - Continue to Verification
            </button>
          </div>
        </SlideUpModal>

        {/* Mnemonic Verification Modal - No Wallet State */}
        <SlideUpModal
          isOpen={showModal === 'verify-mnemonic'}
          onClose={() => {}} // Prevent closing during verification
          title="Verify Your Seed Phrase"
        >
          <div className="p-6">
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-center space-x-2 mb-2">
                <Shield className="w-5 h-5 text-blue-400" />
                <span className="text-blue-400 font-medium">Verification Required</span>
              </div>
              <p className="text-blue-300 text-sm">
                Please enter the following words from your seed phrase to verify you've saved it correctly.
              </p>
            </div>
            
            <div className="space-y-4">
              {mnemonicVerification.positions.map((position, index) => (
                <div key={index}>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Word #{position + 1}
                  </label>
                  <input
                    type="text"
                    value={mnemonicVerification.userInputs[index]}
                    onChange={(e) => handleVerificationInputChange(index, e.target.value)}
                    placeholder={`Enter word #${position + 1}`}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              ))}
            </div>
            
            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => setShowModal('show-mnemonic')}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 rounded-lg transition-colors duration-200"
              >
                Back to Seed Phrase
              </button>
              <button
                onClick={completeMnemonicVerification}
                disabled={!mnemonicVerification.isValid}
                className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:opacity-50 text-white py-3 rounded-lg transition-colors duration-200"
              >
                {mnemonicVerification.isValid ? 'Complete Setup' : 'Verify Words'}
              </button>
            </div>
          </div>
        </SlideUpModal>

        {/* QR Code Modal */}
        <QRCodeModal
          isOpen={showQRModal}
          onClose={() => setShowQRModal(false)}
          title="Wallet Address"
          data={qrData}
          description="Scan this QR code to share your wallet address"
        />
      </div>
    );
  }

  // Wallet exists state
  console.log('[DEBUG] Showing wallet exists UI, hasBlockchainWallet:', hasBlockchainWallet);
  return (
    <div className="p-4">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-white">Wallet</h1>
          <button
            onClick={() => setShowWalletManager(true)}
            className="p-2 text-gray-400 hover:text-white transition-colors"
            title="Wallet Settings"
          >
            <Settings className="w-6 h-6" />
          </button>
        </div>

        {/* Balance Card */}
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-500 via-blue-600 to-purple-600 rounded-3xl p-6 mb-6 shadow-2xl">
          {/* Background pattern */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent"></div>
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/5 rounded-full"></div>
          <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/5 rounded-full"></div>
          
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <Coins className="w-5 h-5 text-white" />
                </div>
                <span className="text-white/80 text-sm font-medium">Total Balance</span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => syncBalancesMutation.mutate()}
                  disabled={syncBalancesMutation.isPending}
                  className="text-white/60 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
                  title="Sync balance from blockchain"
                >
                  <RefreshCw className={`w-5 h-5 ${syncBalancesMutation.isPending ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setShowBalance(!showBalance)}
                  className="text-white/60 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
                >
                  {showBalance ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            
            <div className="mb-4">
              <div className="text-4xl font-bold text-white mb-1">
                {showBalance ? (
                  <>
                    {typeof blockchainWallet?.balance === 'number' ? blockchainWallet.balance.toFixed(2) : '0.00'} ₱
                  </>
                ) : (
                  '••••••'
                )}
              </div>
              <p className="text-white/70 text-sm">Blockchain Network</p>
            </div>

            {/* Current Wallet Info */}
            {primaryWallet && (
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-white/80 text-sm font-medium">{primaryWallet.wallet_name}</p>
                    <p className="text-white/60 text-xs font-mono">
                      {primaryWallet.wallet_address.substring(0, 8)}...{primaryWallet.wallet_address.substring(primaryWallet.wallet_address.length - 6)}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {primaryWallet.is_primary && (
                      <>
                        <button
                          onClick={() => copyToClipboard(
                            primaryWallet.wallet_address,
                            'Wallet address'
                          )}
                          className="p-1.5 text-white/60 hover:text-white transition-colors rounded-lg hover:bg-white/10"
                          title="Copy address"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setQrData(primaryWallet.wallet_address);
                            setShowQRModal(true);
                          }}
                          className="p-1.5 text-white/60 hover:text-white transition-colors rounded-lg hover:bg-white/10"
                          title="Show QR code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex items-center space-x-1 bg-yellow-500/20 px-2 py-1 rounded-full">
                          <Star className="w-3 h-3 text-yellow-400" />
                          <span className="text-yellow-400 text-xs font-medium">Primary</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>


        {/* Quick Actions */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-3 gap-3">
            <a
              href="/wallet/bridge"
              className="bg-gray-800/40 backdrop-blur-sm border border-gray-600/20 rounded-2xl p-4 text-center hover:bg-gray-700/40 transition-all duration-200 hover:scale-105"
            >
              <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                <ArrowRightLeft className="w-6 h-6 text-blue-400" />
              </div>
              <span className="text-white text-sm font-medium">Bridge</span>
            </a>
            
            <a
              href="/wallet/mining"
              className="bg-gray-800/40 backdrop-blur-sm border border-gray-600/20 rounded-2xl p-4 text-center hover:bg-gray-700/40 transition-all duration-200 hover:scale-105"
            >
              <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Cpu className="w-6 h-6 text-green-400" />
              </div>
              <span className="text-white text-sm font-medium">Mining</span>
            </a>
            
            <a
              href="/wallet/transactions"
              className="bg-gray-800/40 backdrop-blur-sm border border-gray-600/20 rounded-2xl p-4 text-center hover:bg-gray-700/40 transition-all duration-200 hover:scale-105"
            >
              <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                <History className="w-6 h-6 text-purple-400" />
              </div>
              <span className="text-white text-sm font-medium">History</span>
            </a>
          </div>
        </div>

        {/* Activity Section */}
        {transactions && transactions.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Activity</h2>
              <a href="/wallet/transactions" className="text-blue-400 text-sm font-medium hover:text-blue-300 transition-colors">
                See All
              </a>
            </div>
            <div className="bg-gray-800/40 backdrop-blur-sm border border-gray-600/20 rounded-2xl p-4">
              <div className="space-y-3">
                {transactions.slice(0, 5).map((tx: Transaction, index: number) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-700/30 rounded-xl border border-gray-600/10">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        tx.type === 'send' ? 'bg-red-500/20' : 
                        tx.type === 'receive' ? 'bg-green-500/20' : 'bg-blue-500/20'
                      }`}>
                        {tx.type === 'send' ? (
                          <Send className="w-5 h-5 text-red-400" />
                        ) : tx.type === 'receive' ? (
                          <ArrowRightLeft className="w-5 h-5 text-green-400" />
                        ) : (
                          <Cpu className="w-5 h-5 text-blue-400" />
                        )}
                      </div>
                      <div>
                        <p className="text-white text-sm font-medium">
                          {tx.type === 'send' ? 'Sent' : tx.type === 'receive' ? 'Received' : 'Mining Reward'}
                        </p>
                        <p className="text-gray-400 text-xs">
                          {new Date(tx.timestamp).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${
                        tx.type === 'send' ? 'text-red-400' : 'text-green-400'
                      }`}>
                        {tx.type === 'send' ? '-' : '+'}{typeof tx.amount === 'number' ? tx.amount.toFixed(2) : '0.00'} ₱
                      </p>
                      <p className={`text-xs font-medium ${
                        tx.status === 'confirmed' ? 'text-green-400' : 'text-yellow-400'
                      }`}>
                        {tx.status}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="bg-gray-800/40 backdrop-blur-sm border border-gray-600/20 rounded-2xl p-4">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
              <Wallet2 className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h4 className="text-white font-medium mb-2">Your Blockchain Wallet</h4>
              <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
                <p>
                  <span className="text-white font-medium">Total Balance:</span> Your main wallet balance stored on the blockchain network. This includes mining rewards, bridge transfers, and all ₱ tokens.
                </p>
                <p>
                  Use Bridge to transfer game tokens to your blockchain wallet, or Mining to earn ₱ tokens directly to this address.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Wallet Manager Modal */}
        <SlideUpModal
          isOpen={showWalletManager}
          onClose={() => setShowWalletManager(false)}
          title="Wallet Settings"
        >
          <div className="max-h-96 overflow-y-auto">
            <WalletManager 
              showActions={true}
              onSelectWallet={(wallet) => {
                setShowWalletManager(false);
                toast.success(`Switched to ${wallet.wallet_name}`);
                // Invalidate both wallet lists and balance queries to refresh everything
                queryClient.invalidateQueries({ queryKey: ['blockchain-wallets'] });
                queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
                queryClient.invalidateQueries({ queryKey: ['blockchain-transactions'] });
              }}
            />
          </div>
        </SlideUpModal>
      </div>

      {/* Show Mnemonic Modal */}
      <SlideUpModal
        isOpen={showModal === 'show-mnemonic'}
        onClose={() => setShowModal('verify-mnemonic')}
        title="Your Seed Phrase"
      >
        <div className="p-6">
          <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-4">
            <div className="flex items-center space-x-2 mb-2">
              <Shield className="w-5 h-5 text-red-400" />
              <span className="text-red-400 font-medium">Important!</span>
            </div>
            <p className="text-red-300 text-sm">
              Save this seed phrase securely. You'll need it to recover your wallet.
            </p>
          </div>
          
          {mnemonic && (
            <div className="bg-gray-800 border border-gray-600 rounded-lg p-4 mb-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                {mnemonic.split(' ').map((word, index) => (
                  <span key={index} className="bg-gray-700 text-white px-2 py-1 rounded text-sm">
                    {index + 1}. {word}
                  </span>
                ))}
              </div>
              <button
                onClick={() => copyToClipboard(mnemonic, 'Seed phrase')}
                className="w-full mt-4 bg-gray-700 hover:bg-gray-600 text-white py-2 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
              >
                <Copy className="w-4 h-4" />
                <span>Copy Seed Phrase</span>
              </button>
            </div>
          )}
          
          <button
            onClick={() => setShowModal('verify-mnemonic')}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg transition-colors duration-200"
          >
            I've Saved It Securely - Continue to Verification
          </button>
        </div>
      </SlideUpModal>

      {/* Mnemonic Verification Modal */}
      <SlideUpModal
        isOpen={showModal === 'verify-mnemonic'}
        onClose={() => {}} // Prevent closing during verification
        title="Verify Your Seed Phrase"
      >
        <div className="p-6">
          <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4 mb-4">
            <div className="flex items-center space-x-2 mb-2">
              <Shield className="w-5 h-5 text-blue-400" />
              <span className="text-blue-400 font-medium">Verification Required</span>
            </div>
            <p className="text-blue-300 text-sm">
              Please enter the following words from your seed phrase to verify you've saved it correctly.
            </p>
          </div>
          
          <div className="space-y-4">
            {mnemonicVerification.positions.map((position, index) => (
              <div key={index}>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Word #{position + 1}
                </label>
                <input
                  type="text"
                  value={mnemonicVerification.userInputs[index]}
                  onChange={(e) => handleVerificationInputChange(index, e.target.value)}
                  placeholder={`Enter word #${position + 1}`}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                />
              </div>
            ))}
          </div>
          
          <div className="mt-6 flex space-x-3">
            <button
              onClick={() => setShowModal('show-mnemonic')}
              className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 rounded-lg transition-colors duration-200"
            >
              Back to Seed Phrase
            </button>
            <button
              onClick={completeMnemonicVerification}
              disabled={!mnemonicVerification.isValid}
              className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:opacity-50 text-white py-3 rounded-lg transition-colors duration-200"
            >
              {mnemonicVerification.isValid ? 'Complete Setup' : 'Verify Words'}
            </button>
          </div>
        </div>
      </SlideUpModal>

      {/* QR Code Modal for existing wallet */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        title="Wallet Address"
        data={qrData}
        description="Scan this QR code to share your wallet address"
      />
    </div>
  );
};

export default WalletPage;