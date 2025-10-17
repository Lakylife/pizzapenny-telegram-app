// /src/components/WalletConnectModal.tsx
import React from 'react';
import { Wallet, Gift, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useTonConnectSafe } from '../hooks/useTonConnectSafe';
import { SlideUpModal } from './modals/SlideUpModal';
import toast from 'react-hot-toast';

interface WalletConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (walletAddress: string) => void;
  hasReceivedReward: boolean;
  isConnecting: boolean;
}

export const WalletConnectModal: React.FC<WalletConnectModalProps> = ({
  isOpen,
  onClose,
  onConnect,
  hasReceivedReward,
  isConnecting
}) => {
  const { connected, account, openModal } = useTonConnectSafe();
  const walletAddress = account?.address || '';

  const handleConnect = async () => {
    if (!connected) {
      console.log('Opening TonConnect modal to connect wallet');
      try {
        await openModal();
        // The connection will be handled by the global event listener
      } catch (error) {
        console.error('Error opening TonConnect modal:', error);
        toast.error('Failed to open wallet connection dialog. Please try again.');
      }
    } else if (walletAddress) {
      console.log('Wallet connected, claiming reward with address:', walletAddress);
      onConnect(walletAddress);
    } else {
      console.error('Wallet is connected but address is not available');
      toast.error('Wallet address not found. Please try reconnecting your wallet.');
    }
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      title="Connect TON Wallet"
      size="md"
    >
      <div className="space-y-6 p-4">
        <div className="bg-gray-800/50 rounded-xl p-6 border border-gray-700">
          <div className="flex items-center space-x-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-full flex items-center justify-center">
              <Wallet className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                {connected ? 'Your Wallet Is Connected' : 'Connect Your TON Wallet'}
              </h3>
              <p className="text-gray-400 text-sm">
                {connected 
                  ? hasReceivedReward 
                    ? 'Your reward has been claimed' 
                    : 'You can now receive your reward' 
                  : 'Connect to receive a one-time reward'}
              </p>
            </div>
          </div>

          {connected && (
            <div className="bg-gray-700/50 rounded-lg p-3 mb-4 border border-gray-600 break-all">
              <p className="text-xs text-gray-300">Wallet Address:</p>
              <p className="text-sm text-cyan-400 mt-1 font-mono">{walletAddress}</p>
            </div>
          )}

          {/* Only show reward info if it hasn't been claimed */}
          {!hasReceivedReward && (
            <div className="bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-xl p-4 border border-purple-500/30">
              <div className="flex items-start space-x-3">
                <Gift className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-lg font-semibold text-purple-400">One-Time Reward</p>
                  <p className="text-sm text-gray-300 mt-1">
                    Connect your TON wallet and get <span className="text-cyan-400 font-bold">1,000 PZPNY</span> tokens instantly!
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    This is a one-time reward for connecting your wallet.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Confirmed reward claimed message */}
          {hasReceivedReward && (
            <div className="mt-4 bg-green-500/10 rounded-lg p-3 border border-green-500/30 flex items-center space-x-3">
              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
              <p className="text-sm text-gray-200">
                You've already received your one-time wallet connection reward!
              </p>
            </div>
          )}
        </div>

        {/* Warning note only if reward hasn't been claimed */}
        {!hasReceivedReward && (
          <div className="bg-yellow-500/10 rounded-xl p-4 border border-yellow-500/30">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-gray-300">
                You'll receive 1,000 PZPNY tokens as a reward for connecting your wallet. This reward can only be claimed once.
              </p>
            </div>
          </div>
        )}

        <div className="flex space-x-4">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-xl transition-all duration-300"
          >
            {hasReceivedReward ? 'Close' : 'Cancel'}
          </button>

          {/* Only show action button if reward hasn't been claimed */}
          {!hasReceivedReward && (
            <button
              onClick={handleConnect}
              disabled={hasReceivedReward || isConnecting}
              className={`flex-1 font-bold py-3 rounded-xl transition-all duration-300 flex items-center justify-center space-x-2 
                ${!hasReceivedReward && !isConnecting 
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white' 
                  : 'bg-gray-700 text-gray-400 cursor-not-allowed'}`}
            >
              {isConnecting ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  <span>Processing...</span>
                </>
              ) : connected ? (
                <>
                  <Gift className="w-5 h-5 mr-2" />
                  <span>Claim Reward</span>
                </>
              ) : (
                <>
                  <Wallet className="w-5 h-5 mr-2" />
                  <span>Connect Wallet</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </SlideUpModal>
  );
};