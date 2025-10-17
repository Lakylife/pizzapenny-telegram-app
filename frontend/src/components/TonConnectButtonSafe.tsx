// /var/www/pizzapenny.com/new_app/frontend/src/components/TonConnectButtonSafe.tsx
import React, { useEffect } from 'react';
import { Wallet } from 'lucide-react';
import { TonConnectButton, useTonConnectUI } from '@tonconnect/ui-react';

export const TonConnectButtonSafe: React.FC = () => {
  const [tonConnectUI] = useTonConnectUI();
  
  useEffect(() => {
    if (tonConnectUI) {
      console.log('[TonConnectButtonSafe] TonConnectUI available:', {
        connected: tonConnectUI.connected,
        account: tonConnectUI.account
      });
    }
  }, [tonConnectUI]);
  
  try {
    return <TonConnectButton />;
  } catch (error) {
    console.warn('TonConnectButton render error:', error);
    
    // Fallback button
    return (
      <button
        disabled
        className="bg-gray-700 text-gray-400 px-4 py-2 rounded-lg cursor-not-allowed flex items-center space-x-2"
        title="TonConnect not available"
      >
        <Wallet className="w-4 h-4" />
        <span>Wallet Unavailable</span>
      </button>
    );
  }
};