import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from './useAuth';
import { formatTokenAmount } from '../utils/numberFormat';
import { useTonConnectSafe } from './useTonConnectSafe';

interface WalletStatus {
  has_wallet: boolean;
  wallet_address: string;
  has_received_reward: boolean;
}

export const useWalletReward = () => {
  const { user, refreshUser } = useAuth();
  const { connected, account } = useTonConnectSafe();
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [isAutoConnecting, setIsAutoConnecting] = useState(false);

  // Check wallet connection status
  const { data: walletStatus, isLoading, refetch } = useQuery<WalletStatus>({
    queryKey: ['wallet-status'],
    queryFn: async () => {
      console.log('Fetching wallet status...');
      const response = await api.get('/wallet/status');
      console.log('Wallet status response:', response.data);
      return response.data.data;
    },
    enabled: !!user,
  });

  // Connect wallet mutation
  const connectWalletMutation = useMutation({
    mutationFn: async (walletAddress: string) => {
      console.log('Connecting wallet with address:', walletAddress);
      if (!walletAddress) {
        throw new Error('Wallet address is required');
      }
      try {
        const response = await api.post('/wallet/connect', { wallet_address: walletAddress });
        console.log('Connect wallet response:', response.data);
        return response.data;
      } catch (error) {
        console.error('Connect wallet error:', error);
        throw error;
      }
    },
    onSuccess: (data) => {
      console.log('Wallet connect success response:', data);
      
      // Only show toast if user actually received a reward
      if (data.data?.reward_amount && data.data.reward_amount > 0) {
        toast.success(`🎉 Wallet connected! You received ${formatTokenAmount(data.data.reward_amount)} PZPNY tokens!`);
      } else if (data.message?.includes('already')) {
        // Don't show any toast for already connected wallets
        console.log('Wallet already connected, no toast needed');
      } else {
        // This shouldn't happen, but just in case
        console.log('Wallet operation completed (no reward)');
      }
      
      refetch();
      refreshUser();
      setShowConnectModal(false);
      setIsAutoConnecting(false);
    },
    onError: (error: any) => {
      console.error('Wallet connection error:', error);
      const errorMessage = error?.response?.data?.message || 'Failed to connect wallet';
      toast.error(errorMessage);
    },
  });

  const handleConnect = (walletAddress: string) => {
    if (!walletAddress) {
      console.error('No wallet address provided');
      toast.error('Wallet address is required');
      return;
    }
    if (!isAutoConnecting) {
      setIsAutoConnecting(true);
    }
    connectWalletMutation.mutate(walletAddress);
  };

  // Auto-connect when TON Connect connects (only once)
  useEffect(() => {
    const handleConnectionCompleted = () => {
      console.log('[useWalletReward] TON Connect connection completed');
      // Only auto-connect if wallet has never been connected before
      if (connected && account?.address && walletStatus && !walletStatus.has_wallet && !walletStatus.has_received_reward && !isAutoConnecting) {
        console.log('[useWalletReward] Auto-claiming reward for NEW connection:', account.address);
        handleConnect(account.address);
      }
    };

    // Check immediately if already connected but only for NEW wallets
    if (connected && account?.address && walletStatus && 
        !walletStatus.has_wallet && !walletStatus.has_received_reward && 
        !connectWalletMutation.isPending && !isAutoConnecting) {
      console.log('[useWalletReward] New wallet detected, auto-claiming reward');
      handleConnect(account.address);
    }

    window.addEventListener('ton-connect-ui-connection-completed', handleConnectionCompleted);
    return () => {
      window.removeEventListener('ton-connect-ui-connection-completed', handleConnectionCompleted);
    };
  }, [connected, account?.address, walletStatus?.has_wallet, walletStatus?.has_received_reward, connectWalletMutation.isPending, isAutoConnecting]);

  return {
    walletStatus,
    isLoading,
    connectWallet: handleConnect,
    isConnecting: connectWalletMutation.isPending,
    showConnectModal,
    setShowConnectModal,
  };
};