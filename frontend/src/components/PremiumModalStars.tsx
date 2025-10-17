// frontend/src/components/PremiumModalStars.tsx
import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Crown, Zap, Gift, Check, Star, ExternalLink, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { SlideUpModal } from './modals/SlideUpModal';
import { useAnalytics } from '../hooks/useAnalytics';
import { useAuth } from '../hooks/useAuth';
import { telegramStarsService } from '../services/telegramStarsService';

interface PremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PREMIUM_PRICING = {
  '1week': { price: 2.5, stars: 125, label: '1 Week', discount: null },
  '1month': { price: 3, stars: 150, label: '1 Month', discount: null },
  '3months': { price: 7.5, stars: 375, label: '3 Months', discount: '17%' },
  '6months': { price: 10, stars: 500, label: '6 Months', discount: '44%' },
};

export const PremiumModalStars: React.FC<PremiumModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { trackEvent, events } = useAnalytics();
  const { user } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<keyof typeof PREMIUM_PRICING>('1month');
  const [paymentResult, setPaymentResult] = useState<{
    success: boolean;
    message: string;
    plan?: string;
    stars?: number;
  } | null>(null);
  
  const premiumBenefitsSimple = [
    { label: 'Level Rewards', value: '3x More!', icon: Crown },
    { label: 'Zero Transfer Fees', value: '0%', icon: Zap },
    { label: 'Premium Tasks', value: 'Exclusive', icon: Gift },
    { label: 'Higher Referral Rate', value: '15%', icon: Check }
  ];

  const purchasePremiumMutation = useMutation({
    mutationFn: async (data: { plan: string; paymentUrl?: string }) => {
      const response = await api.post('/user/premium-stars', data);
      return response.data;
    },
    onSuccess: (data: any) => {
      const plan = PREMIUM_PRICING[selectedPlan];
      setPaymentResult({
        success: true,
        message: data.message || 'Premium activated successfully!',
        plan: plan.label,
        stars: plan.stars
      });
      
      trackEvent(events.PREMIUM_PURCHASE, {
        userId: user?.telegram_id,
        plan: selectedPlan,
        planLabel: plan.label,
        stars: plan.stars,
        paymentMethod: 'telegram_stars'
      });
      
      toast.success('Premium activated! Payment verified.');
      if (onSuccess) onSuccess();
    },
    onError: (error: any) => {
      console.error('Premium purchase error:', error);
      
      let errorMessage = 'Failed to upgrade to Premium';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setPaymentResult({
        success: false,
        message: errorMessage
      });
      
      toast.error(errorMessage);
    },
  });

  const handlePurchase = async () => {
    if (!telegramStarsService.isAvailable()) {
      toast.error('Telegram Stars payments are not available. Please update your Telegram app.');
      return;
    }

    setIsProcessing(true);
    try {
      const plan = PREMIUM_PRICING[selectedPlan];
      
      // Open Telegram Stars invoice
      const result = await telegramStarsService.openInvoice({
        title: `PizzaPenny Premium - ${plan.label}`,
        description: `Unlock premium features for ${plan.label}. Get 3x rewards, zero fees, and exclusive tasks!`,
        payload: JSON.stringify({
          type: 'premium',
          plan: selectedPlan,
          userId: user?.id
        }),
        currency: 'XTR',
        prices: [{
          label: `Premium ${plan.label}`,
          amount: plan.stars
        }],
        photoUrl: 'https://mini.pizzapenny.com/logotype.png',
        photoSize: 512,
        photoWidth: 512,
        photoHeight: 512
      });

      if (result.status === 'paid') {
        // Verify payment on backend
        await purchasePremiumMutation.mutateAsync({
          plan: selectedPlan,
          paymentUrl: result.url
        });
      } else if (result.status === 'pending') {
        toast.success('Payment invoice created! Please complete the payment in Telegram.', {
          duration: 5000
        });
        // Keep modal open for user to complete payment
      } else if (result.status === 'cancelled') {
        toast.error('Payment cancelled');
      } else {
        toast.error('Payment failed. Please try again.');
      }
    } catch (error) {
      console.error('Payment error:', error);
      toast.error('Failed to process payment');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SlideUpModal isOpen={isOpen} onClose={onClose} title="Upgrade to Premium" size="lg">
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
          <p className="text-gray-400 text-sm">Pay with Telegram Stars</p>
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
              <div className="flex items-center justify-center space-x-1 text-lg text-gray-200">
                <Star className="w-4 h-4 text-yellow-400" />
                <span>{plan.stars}</span>
              </div>
              {plan.discount && (
                <p className="text-xs text-green-400">Save {plan.discount}</p>
              )}
            </button>
          ))}
        </div>

        <div className="mb-6">
          <button
            onClick={handlePurchase}
            disabled={isProcessing}
            className={`w-full flex items-center justify-center space-x-2 py-4 rounded-lg font-bold transition-all duration-300 ${
              isProcessing
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white'
            }`}
          >
            <Star className="w-5 h-5" />
            <span>{isProcessing ? 'Processing...' : `Pay ${PREMIUM_PRICING[selectedPlan].stars} Stars`}</span>
          </button>
        </div>

        {/* Info box */}
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
          <div className="flex items-start space-x-2">
            <Star className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-blue-400 font-medium">Telegram Stars Payment</p>
              <p className="text-sm text-gray-300 mt-1">
                Pay securely with Telegram Stars. Your premium features will be activated instantly after payment.
              </p>
            </div>
          </div>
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
                <span className="text-white flex items-center">
                  <Star className="w-4 h-4 text-yellow-400 mr-1" />
                  {paymentResult.stars}
                </span>
              </div>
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