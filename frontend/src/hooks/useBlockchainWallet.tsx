// hooks/useBlockchainWallet.tsx - Custom blockchain wallet hook with multi-wallet support
import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../utils/api';
import { useAuth } from './useAuth';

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
  last_balance_update?: string;
  created_at: string;
  updated_at: string;
}

interface LegacyBlockchainWallet {
  address: string;
  publicKey: string;
  encryptedPrivateKey?: string;
  minerID?: string;
  apiSecret?: string;
  created_at: string;
  verified?: boolean;
}

interface UseBlockchainWalletReturn {
  hasBlockchainWallet: boolean;
  loading: boolean;
  wallets: BlockchainWallet[];
  primaryWallet: BlockchainWallet | null;
  walletsCount: number;
  // Legacy support
  blockchainWallet: LegacyBlockchainWallet | null;
  setBlockchainWallet: (wallet: LegacyBlockchainWallet | null) => void;
  clearBlockchainWallet: () => void;
  verifyWalletExists: (address: string) => Promise<boolean>;
}

export const useBlockchainWallet = (): UseBlockchainWalletReturn => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [legacyWallet, setLegacyWalletState] = useState<LegacyBlockchainWallet | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch user's blockchain wallets from backend
  const { data: wallets, isLoading: walletsLoading } = useQuery<BlockchainWallet[]>({
    queryKey: ['blockchain-wallets', user?.id],
    queryFn: async () => {
      try {
        const response = await api.get('/wallet/blockchain/list');
        const walletsData = response.data?.data;
        
        // Ensure we always return an array
        if (!Array.isArray(walletsData)) {
          console.warn('API returned non-array data for wallets:', walletsData);
          return [];
        }
        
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
              console.warn('Sync API returned non-array data, using original:', syncedData);
              return walletsData;
            }
          } catch (syncError) {
            console.warn('Balance sync failed, using cached data:', syncError);
            return walletsData; // Return original data if sync fails
          }
        }
        
        return walletsData;
      } catch (error) {
        console.error('Error fetching blockchain wallets:', error);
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

  const hasBlockchainWallet = (Array.isArray(wallets) && wallets.length > 0) || false;
  const primaryWallet = Array.isArray(wallets) ? (wallets.find(w => w.is_primary) || wallets[0] || null) : null;

  useEffect(() => {
    setLoading(walletsLoading);
  }, [walletsLoading]);

  // Legacy localStorage check for backwards compatibility
  useEffect(() => {
    if (!user || walletsLoading) return;
    
    const loadLegacyWallet = async () => {
      try {
        const storedWallet = localStorage.getItem('blockchain_wallet');
        if (storedWallet) {
          const wallet = JSON.parse(storedWallet);
          
          // If we have legacy wallet but no backend wallets, keep legacy for now
          if (!Array.isArray(wallets) || wallets.length === 0) {
            const exists = await verifyWalletExists(wallet.address);
            if (exists) {
              setLegacyWalletState({
                address: wallet.address,
                publicKey: wallet.publicKey,
                apiSecret: wallet.apiSecret,
                minerID: wallet.minerID,
                created_at: wallet.created_at || new Date().toISOString(),
                verified: true
              });
            } else {
              localStorage.removeItem('blockchain_wallet');
              setLegacyWalletState(null);
            }
          } else {
            // Clear legacy wallet if we have backend wallets
            localStorage.removeItem('blockchain_wallet');
            setLegacyWalletState(null);
          }
        }
      } catch (error) {
        console.error('Error loading legacy blockchain wallet:', error);
        setLegacyWalletState(null);
      }
    };

    loadLegacyWallet();
  }, [user, wallets, walletsLoading]);

  const verifyWalletExists = async (address: string): Promise<boolean> => {
    try {
      const response = await fetch(`https://explorer.pizzapenny.com/api/blockchain/address/${address}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        return data.accountBalance !== undefined || data.balance !== undefined;
      }
      
      return false;
    } catch (error) {
      console.error('Error verifying wallet exists:', error);
      return false;
    }
  };

  const setBlockchainWallet = (wallet: LegacyBlockchainWallet | null) => {
    if (wallet) {
      try {
        localStorage.setItem('blockchain_wallet', JSON.stringify(wallet));
        setLegacyWalletState(wallet);
      } catch (error) {
        console.error('Error saving blockchain wallet:', error);
      }
    } else {
      clearBlockchainWallet();
    }
  };

  const clearBlockchainWallet = () => {
    try {
      localStorage.removeItem('blockchain_wallet');
      setLegacyWalletState(null);
    } catch (error) {
      console.error('Error clearing blockchain wallet:', error);
    }
  };

  return {
    hasBlockchainWallet: hasBlockchainWallet || !!legacyWallet,
    loading,
    wallets: Array.isArray(wallets) ? wallets : [],
    primaryWallet,
    walletsCount: Array.isArray(wallets) ? wallets.length : 0,
    // Legacy support
    blockchainWallet: legacyWallet,
    setBlockchainWallet,
    clearBlockchainWallet,
    verifyWalletExists
  };
};