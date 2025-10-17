import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Crown, Zap, Gift, Check, Wallet, ExternalLink, CheckCircle, XCircle } from 'lucide-react';
import { useTonConnectUI } from '@tonconnect/ui-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { SlideUpModal } from './modals/SlideUpModal';
import { useAnalytics } from '../hooks/useAnalytics';
import { useAuth } from '../hooks/useAuth';

interface PremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PREMIUM_PRICING = {
  '1week': { price: 2.5, label: '1 Week', discount: null },
  '1month': { price: 3, label: '1 Month', discount: null },
  '3months': { price: 7.5, label: '3 Months', discount: '17%' },
  '6months': { price: 10, label: '6 Months', discount: '44%' },
};


export const PremiumModal: React.FC<PremiumModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [tonConnectUI] = useTonConnectUI();
  const { trackEvent, events } = useAnalytics();
  const { user } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<keyof typeof PREMIUM_PRICING>('1month');
  const [paymentResult, setPaymentResult] = useState<{
    success: boolean;
    message: string;
    blockchainUrl?: string;
    plan?: string;
    price?: number;
  } | null>(null);
  
  // Get wallet address from environment
  const premiumWalletAddress = import.meta.env.VITE_PREMIUM_WALLET_ADDRESS || "UQAE7X-xW1mg0QqCdTtIAtmJnyLvvint_ENa3pO9QQKTyudS";
  
  // Debug: Log wallet address
  console.log('[PREMIUM DEBUG] Using wallet address:', premiumWalletAddress);
  console.log('[PREMIUM DEBUG] Environment vars:', {
    VITE_PREMIUM_WALLET_ADDRESS: import.meta.env.VITE_PREMIUM_WALLET_ADDRESS,
    VITE_API_URL: import.meta.env.VITE_API_URL
  });
  
  // Define benefits in format matching the original Upgrade modal
  const premiumBenefitsSimple = [
    { label: 'Level Rewards', value: '3x More!', icon: Crown },
    { label: 'Zero Transfer Fees', value: '0%', icon: Zap },
    { label: 'Premium Tasks', value: 'Exclusive', icon: Gift },
    { label: 'Higher Referral Rate', value: '15%', icon: Check }
  ];

  const purchasePremiumMutation = useMutation({
    mutationFn: async () => {
      if (!tonConnectUI.connected) {
        throw new Error('Wallet not connected');
      }

      // Create TON transaction
      const selectedPrice = PREMIUM_PRICING[selectedPlan].price;
      const transaction = {
        validUntil: Math.floor(Date.now() / 1000) + 3600,
        messages: [
          {
            address: premiumWalletAddress,
            amount: (selectedPrice * 1000000000).toString(), // Convert to nanotons
            payload: `premium_purchase_${selectedPlan}`,
          },
        ],
      };

      try {
        console.log('[PREMIUM FRONTEND] ========== TRANSACTION START ==========');
        console.log('[PREMIUM FRONTEND] Sending transaction:', transaction);
        console.log('[PREMIUM FRONTEND] Selected plan:', selectedPlan);
        console.log('[PREMIUM FRONTEND] Expected amount:', PREMIUM_PRICING[selectedPlan].price, 'TON');
        console.log('[PREMIUM FRONTEND] Wallet info:', {
          connected: tonConnectUI.connected,
          account: tonConnectUI.account,
          wallet: tonConnectUI.wallet
        });
        
        const result = await tonConnectUI.sendTransaction(transaction);
        console.log('[PREMIUM FRONTEND] Transaction result:', result);
        console.log('[PREMIUM FRONTEND] Transaction BOC:', result?.boc);
        console.log('[PREMIUM FRONTEND] BOC length:', result?.boc?.length || 0);
        
        // Check if this looks like a TON Space transaction
        const isTonSpaceTransaction = result?.boc && (
          result.boc.length > 100 ||
          result.boc.includes('te6cc') ||
          result.boc.startsWith('b5ee9c72')
        );
        
        if (isTonSpaceTransaction) {
          console.log('[PREMIUM FRONTEND] 🔍 Detected TON Space wallet transaction');
        }
        
        if (!result || !result.boc) {
          console.error('[PREMIUM FRONTEND] ❌ No transaction data received');
          throw new Error('Transaction failed: No transaction data received from wallet');
        }
        
        console.log('[PREMIUM FRONTEND] ✅ Transaction sent successfully, verifying on backend...');
        
        // Verify transaction on backend
        const requestData = {
          transaction_hash: result.boc,
          plan: selectedPlan,
        };
        
        console.log('[PREMIUM FRONTEND] Backend request data:', requestData);
        
        const response = await api.post('/user/premium', requestData);
        
        console.log('[PREMIUM FRONTEND] Backend response:', response.data);
        console.log('[PREMIUM FRONTEND] ========== TRANSACTION SUCCESS ==========');
        
        return {
          ...response.data,
          transactionHash: result.boc
        };
      } catch (error: any) {
        console.error('[PREMIUM FRONTEND] ❌ Transaction failed:', error);
        console.error('[PREMIUM FRONTEND] Error details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status
        });
        console.log('[PREMIUM FRONTEND] ========== TRANSACTION FAILED ==========');
        
        // Handle specific wallet errors more gracefully
        if (error.message?.includes('TON_CONNECT_SDK_ERROR')) {
          if (error.message?.includes('Transaction was not sent')) {
            throw new Error('Payment cancelled by user or wallet. No funds were charged.');
          } else if (error.message?.includes('Insufficient funds')) {
            throw new Error('Insufficient TON balance in your wallet. Please add more TON and try again.');
          } else {
            throw new Error('Wallet error occurred. Please check your wallet connection and try again.');
          }
        }
        
        // Handle backend errors
        if (error.response?.data?.message) {
          throw new Error(error.response.data.message);
        }
        
        throw error;
      }
    },
    onSuccess: (data: any) => {
      const plan = PREMIUM_PRICING[selectedPlan];
      setPaymentResult({
        success: true,
        message: data.message || 'Premium activated successfully!',
        blockchainUrl: data.blockchain_url,
        plan: plan.label,
        price: plan.price
      });
      
      // Track premium purchase event
      trackEvent(events.PREMIUM_PURCHASE, {
        userId: user?.telegram_id,
        plan: selectedPlan,
        planLabel: plan.label,
        price: plan.price,
        transactionHash: data.transactionHash
      });
      
      toast.success('Premium activated! Payment verified on blockchain.');
      if (onSuccess) onSuccess();
    },
    onError: (error: any) => {
      console.error('Premium purchase error:', error);
      
      let errorMessage = 'Failed to upgrade to Premium';
      
      // Handle specific error types
      if (error.message?.includes('TON_CONNECT_SDK_ERROR')) {
        if (error.message?.includes('Transaction was not sent')) {
          errorMessage = 'Payment cancelled. Please try again or contact support if you need help.';
        } else if (error.message?.includes('Wallet not connected')) {
          errorMessage = 'Wallet not connected. Please connect your wallet and try again.';
        } else {
          errorMessage = 'Wallet connection error. Please check your wallet and try again.';
        }
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message && !error.message.includes('TON_CONNECT_SDK_ERROR')) {
        errorMessage = error.message;
      }
      
      setPaymentResult({
        success: false,
        message: errorMessage,
        blockchainUrl: undefined
      });
      
      toast.error(errorMessage);
    },
  });

  const handlePurchase = async () => {
    if (!tonConnectUI.connected) {
      toast.error('Please connect your wallet first');
      tonConnectUI.openModal();
      return;
    }

    setIsProcessing(true);
    try {
      await purchasePremiumMutation.mutateAsync();
    } finally {
      setIsProcessing(false);
    }
  };


  console.log('[PREMIUM MODAL DEBUG] Rendering modal:', { isOpen, isProcessing, paymentResult });
  
  return (
    <SlideUpModal isOpen={isOpen} onClose={onClose} title="Upgrade to Premium" size="lg">

            {/* Benefits section styled like original Upgrade modal */}
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-yellow-400 text-xl font-bold mb-2">Premium Benefits</h3>
                <p className="text-gray-400">Unlock exclusive features and boost your earnings!</p>
              </div>

              <div className="bg-gray-800/50 rounded-lg p-4 space-y-3">
                {premiumBenefitsSimple.map(benefit => (
                  <div key={benefit.label} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <benefit.icon className="w-5 h-5 text-yellow-400" />
                      <span className="text-white">{benefit.label}</span>
                    </div>
                    <span className="text-yellow-400 font-semibold">{benefit.value}</span>
                  </div>
                ))}
              </div>

              <div className="text-center p-4 bg-yellow-500/10 rounded-lg border border-yellow-500/30">
                <p className="text-yellow-400 text-2xl font-bold">Premium Plans</p>
                <p className="text-gray-400 text-sm">Choose your subscription</p>
                <p className="text-xs text-gray-500 mt-1">Save more with longer plans</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {Object.entries(PREMIUM_PRICING).map(([key, plan]) => (
                  <button
                    key={key}
                    onClick={() => setSelectedPlan(key as keyof typeof PREMIUM_PRICING)}
                    className={`p-3 bg-gray-800/50 rounded-lg border ${
                      selectedPlan === key
                        ? 'border-yellow-500/30 bg-yellow-500/10'
                        : 'border-gray-700 hover:border-yellow-500/30'
                    }`}
                  >
                    <p className="text-yellow-400 font-semibold">{plan.label}</p>
                    <p className="text-lg text-gray-200">{plan.price} TON</p>
                    {plan.discount && (
                      <p className="text-xs text-green-400">Save {plan.discount}</p>
                    )}
                  </button>
                ))}
              </div>

              <div className="mb-6">
                {tonConnectUI.connected ? (
                  <button
                    onClick={handlePurchase}
                    disabled={isProcessing}
                    className={`w-full flex items-center justify-center space-x-2 py-4 rounded-lg font-bold transition-all duration-300 ${
                      isProcessing
                        ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white'
                    }`}
                  >
                    <Wallet className="w-5 h-5" />
                    <span>{isProcessing ? 'Processing...' : 'Pay with TON'}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => tonConnectUI.openModal()}
                    className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 py-4 rounded-lg text-white font-bold transition-all duration-300"
                  >
                    <Wallet className="w-5 h-5" />
                    <span>Connect Wallet</span>
                  </button>
                )}
              </div>
            </div>

            {/* Payment Result Section */}
            {paymentResult && (
              <div className={`mt-6 p-4 rounded-lg border ${
                paymentResult.success 
                  ? 'bg-green-500/10 border-green-500/30' 
                  : 'bg-red-500/10 border-red-500/30'
              }`}>
                <div className="flex items-center space-x-3 mb-3">
                  {paymentResult.success ? (
                    <CheckCircle className="w-6 h-6 text-green-400" />
                  ) : (
                    <XCircle className="w-6 h-6 text-red-400" />
                  )}
                  <div>
                    <h4 className={`font-semibold ${
                      paymentResult.success ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {paymentResult.success ? 'Payment Successful' : 'Payment Failed'}
                    </h4>
                    <p className="text-gray-300 text-sm">{paymentResult.message}</p>
                  </div>
                </div>

                {paymentResult.success && (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Plan:</span>
                      <span className="text-white">{paymentResult.plan}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Amount:</span>
                      <span className="text-white">{paymentResult.price} TON</span>
                    </div>
                  </div>
                )}

                {paymentResult.blockchainUrl && (
                  <div className="mt-3">
                    <a
                      href={paymentResult.blockchainUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-2 text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>View on Blockchain Explorer</span>
                    </a>
                  </div>
                )}

                {paymentResult.success && (
                  <button
                    onClick={onClose}
                    className="w-full mt-4 bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg font-semibold transition-colors"
                  >
                    Continue to Premium Features
                  </button>
                )}
              </div>
            )}
    </SlideUpModal>
  );
};