// frontend/src/components/WalletManager.tsx - Component for managing multiple blockchain wallets
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { 
  Plus, Edit2, Star, StarOff, Trash2, Copy, Check,
  Wallet, ChevronRight, Loader2, LogOut, Download, RefreshCw, 
  Eye, Shield, Info
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { SlideUpModal } from './modals/SlideUpModal';

interface BlockchainWallet {
  id: number;
  wallet_name: string;
  wallet_address: string;
  wallet_order: number;
  is_primary: boolean;
  public_key?: string;
  api_secret?: string;
  miner_id?: string;
  balance?: number;
  created_at: string;
  updated_at: string;
}

interface WalletManagerProps {
  onSelectWallet?: (wallet: BlockchainWallet) => void;
  showActions?: boolean;
}

export const WalletManager: React.FC<WalletManagerProps> = ({ 
  onSelectWallet, 
  showActions = true 
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState<string | null>(null);
  const [selectedWallet, setSelectedWallet] = useState<BlockchainWallet | null>(null);
  const [newName, setNewName] = useState('');
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);
  
  // Create/Import wallet states
  const [password, setPassword] = useState('');
  const [walletAddress, setWalletAddress] = useState('');
  
  // Disconnect all wallets function
  const disconnectAllWallets = () => {
    setShowModal('disconnect');
  };

  // Fetch user's blockchain wallets
  const { data: walletsData, isLoading } = useQuery<BlockchainWallet[]>({
    queryKey: ['wallet-manager-wallets', user?.id],
    queryFn: async () => {
      try {
        console.log('WalletManager: Fetching wallets for user:', user?.id);
        const response = await api.get('/wallet/blockchain/list');
        console.log('WalletManager: API response:', response.data);
        const walletsData = response.data?.data;
        
        // Ensure we always return an array
        if (!Array.isArray(walletsData)) {
          console.warn('WalletManager API returned non-array data for wallets:', walletsData);
          return [];
        }
        
        console.log('WalletManager: Returning wallets:', walletsData);
        
        // Automatically sync balances when fetching wallets (for cross-device sync)
        if (walletsData.length > 0) {
          try {
            await api.post('/wallet/blockchain/sync-balances');
            // Refetch after sync to get updated balances
            const syncedResponse = await api.get('/wallet/blockchain/list');
            const syncedData = syncedResponse.data?.data;
            
            // Ensure synced data is also an array
            if (Array.isArray(syncedData)) {
              return syncedData;
            } else {
              console.warn('WalletManager sync API returned non-array data, using original:', syncedData);
              return walletsData;
            }
          } catch (syncError) {
            console.warn('Balance sync failed, using cached data:', syncError);
            return walletsData; // Return original data if sync fails
          }
        }
        
        return walletsData;
      } catch (error) {
        console.error('WalletManager: Error fetching blockchain wallets:', error);
        return [];
      }
    },
    enabled: !!user && !!user.id,
    staleTime: 1 * 60 * 1000, // 1 minute for better cross-device sync
    refetchInterval: 3 * 60 * 1000, // Auto-refresh every 3 minutes
    refetchOnWindowFocus: true, // Refetch when switching back to app
    refetchOnMount: true, // Always refetch on mount
    retry: 3,
  });

  // Ensure wallets is always an array
  const wallets = Array.isArray(walletsData) ? walletsData : [];

  // Rename wallet mutation
  const renameWalletMutation = useMutation({
    mutationFn: async (data: { walletId: number; newName: string }) => {
      const response = await api.put('/wallet/blockchain/rename', {
        walletId: data.walletId,
        newName: data.newName
      });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Wallet name updated successfully!');
      setShowModal(null);
      setNewName('');
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Error updating wallet name');
    },
  });

  // Set primary wallet mutation
  const setPrimaryMutation = useMutation({
    mutationFn: async (walletId: number) => {
      const response = await api.put('/wallet/blockchain/set-primary', {
        walletId
      });
      return response.data;
    },
    onSuccess: (data, walletId) => {
      toast.success('Primary wallet set successfully!');
      // Invalidate all wallet-related queries to ensure real-time updates
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-transactions'] });
      // Find the wallet that was set as primary and trigger onSelectWallet callback
      if (onSelectWallet) {
        const newPrimaryWallet = wallets.find(w => w.id === walletId);
        if (newPrimaryWallet) {
          setTimeout(() => onSelectWallet(newPrimaryWallet), 100);
        }
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Error setting primary wallet');
    },
  });

  // Delete wallet mutation
  const deleteWalletMutation = useMutation({
    mutationFn: async (walletId: number) => {
      console.log('[FRONTEND DELETE DEBUG] Deleting wallet with ID:', walletId);
      console.log('[FRONTEND DELETE DEBUG] Wallet ID type:', typeof walletId);
      console.log('[FRONTEND DELETE DEBUG] Data being sent:', { walletId });
      
      const response = await api.delete('/wallet/blockchain/delete', {
        data: { walletId }
      });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Wallet disconnected successfully!');
      setShowModal(null);
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Error disconnecting wallet');
    },
  });

  // Create blockchain wallet mutation
  const createWalletMutation = useMutation({
    mutationFn: async (data: { passphrase: string }) => {
      const response = await api.post('/wallet/blockchain/create', {
        passphrase: data.passphrase
      });
      return response.data;
    },
    onSuccess: (data) => {
      const message = data.seamlessCreation 
        ? 'New wallet created instantly!' 
        : 'Blockchain wallet created successfully!';
      toast.success(message);
      setShowModal(null);
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
    },
    onError: (error: any) => {
      console.error('Error creating wallet:', error);
      toast.error(error.response?.data?.error || 'Failed to create wallet');
    },
  });

  // Import blockchain wallet mutation
  const importWalletMutation = useMutation({
    mutationFn: async (data: { address: string; passphrase: string }) => {
      const response = await api.post('/wallet/blockchain/retrieve', data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success('Blockchain wallet imported successfully!');
      setShowModal(null);
      setPassword('');
      setWalletAddress('');
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
    },
    onError: (error: any) => {
      console.error('Error importing wallet:', error);
      toast.error(error.response?.data?.error || 'Failed to import wallet');
    },
  });

  // Disconnect all wallets mutation
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      // Clear all wallets from backend and localStorage
      const walletIds = wallets.map(w => w.id);
      for (const walletId of walletIds) {
        try {
          await api.delete('/wallet/blockchain/delete', { data: { walletId } });
        } catch (error) {
          console.warn(`Failed to delete wallet ${walletId}:`, error);
        }
      }
      
      // Clear localStorage
      localStorage.removeItem('blockchain_wallet');
      
      return true;
    },
    onSuccess: () => {
      toast.success('All wallets disconnected successfully!');
      setShowModal(null);
      queryClient.invalidateQueries({ queryKey: ['wallet-manager-wallets', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-wallet'] });
      // Refresh the page to reset state
      window.location.reload();
    },
    onError: (error: any) => {
      toast.error('Error disconnecting wallets');
      console.error('Disconnect error:', error);
    },
  });

  const handleRename = (wallet: BlockchainWallet) => {
    setSelectedWallet(wallet);
    setNewName(wallet.wallet_name);
    setShowModal('rename');
  };

  const handleDelete = (wallet: BlockchainWallet) => {
    setSelectedWallet(wallet);
    setShowModal('delete');
  };

  const handleCreateWallet = () => {
    // If user has existing wallets, allow seamless creation without password
    const hasExistingWallets = wallets && wallets.length > 0;
    
    if (!hasExistingWallets && !password) {
      toast.error('Please enter a password for your first wallet');
      return;
    }
    
    createWalletMutation.mutate({ passphrase: password });
  };

  const handleImportWallet = () => {
    if (!walletAddress || !password) {
      toast.error('Please fill in all fields');
      return;
    }
    importWalletMutation.mutate({ address: walletAddress, passphrase: password });
  };

  const copyAddress = (address: string) => {
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    toast.success('Address copied!');
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const formatAddress = (address: string) => {
    return `${address.substring(0, 8)}...${address.substring(address.length - 6)}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  console.log('WalletManager - user:', user);
  console.log('WalletManager - walletsData:', walletsData);
  console.log('WalletManager - wallets:', wallets);
  console.log('WalletManager - isLoading:', isLoading);
  console.log('WalletManager - wallets.length:', wallets.length);

  if (isLoading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="w-8 h-8 text-blue-400 mx-auto mb-2 animate-spin" />
        <p className="text-gray-400">Loading wallets...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Wallets List */}
      <div className="space-y-3">
        {wallets.length === 0 ? (
          <div className="text-center py-8">
            <Wallet className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">No Wallets Found</h3>
            <p className="text-gray-400 text-sm">
              You don't have any blockchain wallets connected yet.
            </p>
          </div>
        ) : (
          wallets.map((wallet) => (
          <div
            key={wallet.id}
            className={`bg-gray-800/50 border rounded-xl p-4 transition-all duration-200 ${
              wallet.is_primary 
                ? 'border-yellow-500/50 bg-yellow-500/10' 
                : 'border-gray-600/30 hover:border-gray-500/50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div 
                className={`flex items-center space-x-3 ${onSelectWallet ? 'cursor-pointer hover:bg-gray-700/30 rounded-lg p-2 -m-2' : ''}`}
                onClick={() => onSelectWallet?.(wallet)}
              >
                <div className="relative">
                  <Wallet className="w-8 h-8 text-blue-400" />
                  {Boolean(wallet.is_primary) && (
                    <Star className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <h3 className="font-semibold text-white">{wallet.wallet_name}</h3>
                    {Boolean(wallet.is_primary) && (
                      <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded-full">
                        Primary
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-sm text-gray-400 font-mono">
                      {formatAddress(wallet.wallet_address)}
                    </span>
                    {Boolean(wallet.is_primary) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          copyAddress(wallet.wallet_address);
                        }}
                        className="text-gray-400 hover:text-blue-400 transition-colors"
                      >
                        {copiedAddress === wallet.wallet_address ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {showActions && (
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => {
                      setSelectedWallet(wallet);
                      setShowModal('details');
                    }}
                    className="p-1.5 text-gray-400 hover:text-blue-400 transition-colors"
                    title="View Details"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleRename(wallet)}
                    className="p-1.5 text-gray-400 hover:text-blue-400 transition-colors"
                    title="Rename"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {!Boolean(wallet.is_primary) && (
                    <button
                      onClick={() => setPrimaryMutation.mutate(wallet.id)}
                      className="p-1.5 text-gray-400 hover:text-yellow-400 transition-colors"
                      title="Set as primary & switch to this wallet"
                      disabled={setPrimaryMutation.isPending}
                    >
                      <StarOff className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => handleDelete(wallet)}
                    className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"
                    title="Disconnect this wallet"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
          ))
        )}
      </div>

      {/* Action Buttons */}
      {showActions && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowModal('create')}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl p-3 transition-all duration-200 flex items-center justify-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span className="text-sm">Create</span>
            </button>
            
            <button
              onClick={() => setShowModal('import')}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl p-3 transition-all duration-200 flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Import</span>
            </button>
          </div>
          
          <button
            onClick={disconnectAllWallets}
            className="w-full bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white rounded-xl p-3 transition-all duration-200 flex items-center justify-center space-x-2"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-sm">Disconnect All Wallets</span>
          </button>
        </div>
      )}

      {/* Rename Modal */}
      <SlideUpModal
        isOpen={showModal === 'rename'}
        onClose={() => setShowModal(null)}
        title="Rename Wallet"
      >
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              New Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter new wallet name"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
              maxLength={255}
            />
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={() => setShowModal(null)}
              className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (selectedWallet && newName.trim()) {
                  renameWalletMutation.mutate({
                    walletId: selectedWallet.id,
                    newName: newName.trim()
                  });
                }
              }}
              disabled={!newName.trim() || renameWalletMutation.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-2 rounded-lg transition-colors"
            >
              {renameWalletMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                'Save'
              )}
            </button>
          </div>
        </div>
      </SlideUpModal>

      {/* Disconnect Single Wallet Confirmation Modal */}
      <SlideUpModal
        isOpen={showModal === 'delete'}
        onClose={() => setShowModal(null)}
        title="Disconnect Wallet"
      >
        <div className="p-6 space-y-4">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-8 h-8 text-red-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Disconnect this wallet?</h3>
            <p className="text-gray-400 text-sm">
              Wallet "{selectedWallet?.wallet_name}" will be removed from this device. You can reconnect it later using your wallet address and password.
            </p>
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={() => setShowModal(null)}
              className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (selectedWallet) {
                  deleteWalletMutation.mutate(selectedWallet.id);
                }
              }}
              disabled={deleteWalletMutation.isPending}
              className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white py-2 rounded-lg transition-colors"
            >
              {deleteWalletMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                'Disconnect'
              )}
            </button>
          </div>
        </div>
      </SlideUpModal>

      {/* Disconnect All Wallets Confirmation Modal */}
      <SlideUpModal
        isOpen={showModal === 'disconnect'}
        onClose={() => setShowModal(null)}
        title="Disconnect All Wallets"
      >
        <div className="p-6 space-y-4">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-8 h-8 text-red-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Disconnect All Wallets?</h3>
            <p className="text-gray-400 text-sm">
              This will remove all your blockchain wallets from this device. You can reconnect them later using your wallet address and password.
            </p>
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={() => setShowModal(null)}
              className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => disconnectMutation.mutate()}
              disabled={disconnectMutation.isPending}
              className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white py-2 rounded-lg transition-colors"
            >
              {disconnectMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                'Disconnect'
              )}
            </button>
          </div>
        </div>
      </SlideUpModal>

      {/* Create Wallet Modal */}
      <SlideUpModal
        isOpen={showModal === 'create'}
        onClose={() => {
          setShowModal(null);
          setPassword('');
        }}
        title="Create New Wallet"
      >
        <div className="p-6 space-y-4">
          {wallets && wallets.length > 0 ? (
            // Seamless creation for existing users
            <div className="text-center">
              <div className="w-16 h-16 bg-green-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Plus className="w-8 h-8 text-green-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Quick Wallet Creation</h3>
              <p className="text-gray-400 text-sm mb-6">
                Since you're already logged in, we can create a new wallet instantly using your existing session.
              </p>
            </div>
          ) : (
            // First wallet creation - requires password
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Wallet Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter a secure password for your first wallet"
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
              />
              <p className="text-gray-400 text-xs mt-2">
                This password will be used for creating additional wallets in the future.
              </p>
            </div>
          )}
          
          <button
            onClick={handleCreateWallet}
            disabled={createWalletMutation.isPending}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-medium py-3 rounded-lg transition-colors duration-200"
          >
            {createWalletMutation.isPending ? (
              <RefreshCw className="w-5 h-5 animate-spin mx-auto" />
            ) : wallets && wallets.length > 0 ? (
              'Create New Wallet Instantly'
            ) : (
              'Create First Wallet'
            )}
          </button>
        </div>
      </SlideUpModal>

      {/* Import Wallet Modal */}
      <SlideUpModal
        isOpen={showModal === 'import'}
        onClose={() => {
          setShowModal(null);
          setPassword('');
          setWalletAddress('');
        }}
        title="Import Existing Wallet"
      >
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Wallet Address
            </label>
            <input
              type="text"
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              placeholder="Enter your wallet address"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Wallet Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your wallet password"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
            />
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

      {/* Wallet Details Modal */}
      <SlideUpModal
        isOpen={showModal === 'details'}
        onClose={() => setShowModal(null)}
        title="Wallet Details"
      >
        {selectedWallet && (
          <div className="p-6 space-y-4">
            <div className="bg-gray-800/30 border border-gray-600/20 rounded-xl p-4 mb-4">
              <h4 className="text-white font-medium mb-2">{selectedWallet.wallet_name}</h4>
              <p className="text-gray-400 text-sm">
                {selectedWallet.is_primary ? 'Primary Wallet' : 'Secondary Wallet'}
              </p>
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Address</label>
              <div className="bg-gray-700 rounded-lg p-3 flex items-center justify-between">
                <span className="text-gray-300 text-sm font-mono truncate mr-2">
                  {selectedWallet.wallet_address}
                </span>
                <button
                  onClick={() => copyToClipboard(selectedWallet.wallet_address, 'Address')}
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Public Key */}
            {selectedWallet.public_key && (
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Public Key</label>
                <div className="bg-gray-700 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-gray-300 text-sm font-mono truncate mr-2">
                    {selectedWallet.public_key}
                  </span>
                  <button
                    onClick={() => copyToClipboard(selectedWallet.public_key!, 'Public Key')}
                    className="text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Miner ID */}
            {selectedWallet.miner_id && (
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Miner ID</label>
                <div className="bg-gray-700 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-gray-300 text-sm font-mono truncate mr-2">
                    {selectedWallet.miner_id}
                  </span>
                  <button
                    onClick={() => copyToClipboard(selectedWallet.miner_id!, 'Miner ID')}
                    className="text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* API Secret */}
            {selectedWallet.api_secret && (
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">API Secret</label>
                <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-red-400 text-sm font-medium">
                      <Shield className="w-4 h-4 inline mr-1" />
                      Keep this secure!
                    </span>
                    <button
                      onClick={() => copyToClipboard(selectedWallet.api_secret!, 'API Secret')}
                      className="text-red-400 hover:text-red-300 transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-gray-300 text-sm font-mono">
                    {'•'.repeat(32)}
                  </span>
                </div>
              </div>
            )}

            {/* Creation Date */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Created</label>
              <div className="bg-gray-700 rounded-lg p-3">
                <span className="text-gray-300 text-sm">
                  {new Date(selectedWallet.created_at).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Security Note */}
            <div className="bg-yellow-600/10 border border-yellow-600/20 rounded-lg p-3">
              <div className="flex items-start space-x-2">
                <Shield className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-yellow-200">
                  <p className="font-semibold mb-1">Security Information</p>
                  <p className="text-xs text-yellow-300">
                    Never share your API secret or private keys with anyone. 
                    These details are only for your reference and blockchain operations.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </SlideUpModal>
    </div>
  );
};

export default WalletManager;