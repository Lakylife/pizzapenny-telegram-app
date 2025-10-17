import React from 'react';

// Import TonConnect directly - it should be available in production
import { 
  useTonConnectUI, 
  TonConnectButton, 
  useTonAddress, 
  useTonWallet 
} from '@tonconnect/ui-react';

// Safe hooks that wrap TonConnect with error handling and rate limiting protection
export const useTonConnectSafe = () => {
  try {
    const [tonConnectUI] = useTonConnectUI();
    
    // Add event listeners for better error tracking
    React.useEffect(() => {
      if (!tonConnectUI) return;
      
      // Check if wallet is already connected on mount
      const checkConnection = async () => {
        try {
          const isConnected = await tonConnectUI.connectionRestored;
          console.log('[useTonConnectSafe] Connection restored check:', isConnected);
          if (isConnected && tonConnectUI.connected) {
            console.log('[useTonConnectSafe] Wallet already connected on mount');
            // Small delay to ensure UI is ready
            setTimeout(() => {
              window.dispatchEvent(new Event('ton-connect-ui-connection-completed'));
            }, 100);
          }
        } catch (error) {
          // Ignore TON Connect SDK errors
          if (error instanceof Error && error.message?.includes('TON_CONNECT_SDK')) {
            console.log('[useTonConnectSafe] Ignoring SDK error during connection check');
          } else {
            console.error('[useTonConnectSafe] Error checking connection:', error);
          }
        }
      };
      
      checkConnection();
      
      const handleConnectionError = (event: any) => {
        console.error('TonConnect connection error:', event.detail || event);
      };
      
      window.addEventListener('ton-connect-connection-error', handleConnectionError);
      
      // Add status change listener with error handling
      const unsubscribe = tonConnectUI.onStatusChange(
        (wallet) => {
          console.log('TonConnect status changed:', wallet);
          if (wallet) {
            console.log('Wallet connected!', {
              account: wallet.account,
              device: wallet.device
            });
            // Force re-render to update UI
            window.dispatchEvent(new Event('ton-connect-ui-connection-completed'));
          }
        },
        (error) => {
          console.error('TonConnect status change error:', error);
          if (error?.message?.includes('Operation aborted')) {
            console.log('User cancelled the connection');
          }
        }
      );
      
      return () => {
        window.removeEventListener('ton-connect-connection-error', handleConnectionError);
        unsubscribe();
      };
    }, [tonConnectUI]);
    
    // Add error handling for rate limits and connection issues
    const safeConnected = (() => {
      try {
        const isConnected = tonConnectUI?.connected || false;
        console.log('[useTonConnectSafe] Connection status:', {
          isConnected,
          account: tonConnectUI?.account,
          wallet: tonConnectUI?.wallet
        });
        return isConnected;
      } catch (error) {
        console.warn('TonConnect connection check failed:', error);
        return false;
      }
    })();
    
    return {
      connected: safeConnected,
      account: (() => {
        try {
          return tonConnectUI?.account || null;
        } catch (error) {
          console.warn('TonConnect account access failed:', error);
          return null;
        }
      })(),
      network: null, // network property removed from TonConnectUI
      connectionRestored: tonConnectUI?.connectionRestored || false,
      openModal: async () => {
        try {
          if (tonConnectUI?.openModal) {
            console.log('Opening TonConnect modal...');
            await tonConnectUI.openModal();
            console.log('TonConnect modal opened successfully');
          } else {
            console.error('TonConnect openModal not available');
          }
        } catch (error: any) {
          // Check if it's a user cancellation
          if (error?.message?.includes('User cancelled') || error?.message?.includes('Operation aborted')) {
            console.log('User cancelled wallet connection');
          } else {
            console.error('Failed to open TonConnect modal:', error);
          }
        }
      },
      closeModal: () => {
        try {
          if (tonConnectUI?.closeModal) {
            tonConnectUI.closeModal();
          }
        } catch (error) {
          console.error('Failed to close TonConnect modal:', error);
        }
      },
      sendTransaction: async (transaction: any) => {
        try {
          if (tonConnectUI?.connected && tonConnectUI?.sendTransaction) {
            return await tonConnectUI.sendTransaction(transaction);
          }
          throw new Error('Wallet not connected or sendTransaction not available');
        } catch (error) {
          console.error('Transaction failed:', error);
          throw error;
        }
      },
      disconnect: async () => {
        try {
          if (tonConnectUI?.connected && tonConnectUI?.disconnect) {
            return await tonConnectUI.disconnect();
          }
        } catch (error) {
          console.error('Disconnect failed:', error);
        }
      },
      TonConnectButton: TonConnectButton,
    };
  } catch (error) {
    console.error('TonConnect hook error:', error);
    // Return fallback implementation
    return {
      connected: false,
      account: null,
      network: null,
      connectionRestored: true,
      openModal: () => {
        console.error('TonConnect hook failed - cannot open modal');
      },
      closeModal: () => {},
      sendTransaction: async () => {
        throw new Error('TonConnect hook failed');
      },
      disconnect: async () => {},
      TonConnectButton: () => (
        <button 
          disabled 
          className="bg-red-700 text-red-400 px-4 py-2 rounded-lg cursor-not-allowed"
          title="TonConnect Error"
        >
          Connect Wallet (Error)
        </button>
      ),
    };
  }
};

// Mock TonConnectUI for fallback
const mockTonConnectUI = [
  {
    connected: false,
    account: null,
    network: null,
    connectionRestored: true,
    openModal: () => console.log('TON Connect not available'),
    closeModal: () => console.log('TON Connect not available'),
    sendTransaction: async () => null,
    disconnect: async () => {},
  },
  {
    setOptions: () => {},
  }
];

export const useTonConnectUISafe = () => {
  try {
    return useTonConnectUI();
  } catch (error) {
    console.warn('TON Connect UI not available');
    return mockTonConnectUI;
  }
};

export const useTonAddressSafe = () => {
  try {
    return useTonAddress();
  } catch (error) {
    console.warn('TON Address not available');
    return '';
  }
};

export const useTonWalletSafe = () => {
  try {
    return useTonWallet();
  } catch (error) {
    console.warn('TON Wallet not available');
    return null;
  }
};