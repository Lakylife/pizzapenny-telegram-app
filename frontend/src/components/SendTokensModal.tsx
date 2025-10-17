// /var/www/pizzapenny.com/new_app/frontend/src/components/SendTokensModal.tsx
import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Send, Crown } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAnalytics } from '../hooks/useAnalytics';
import { api } from '../utils/api';
import toast from 'react-hot-toast';

interface SendTokensModalProps {
  onClose: () => void;
  refreshUser: () => void;
  useWalletSymbol?: boolean; // Use ₱ symbol instead of PZPNY
}

export const SendTokensModal: React.FC<SendTokensModalProps> = ({ onClose, refreshUser, useWalletSymbol = false }) => {
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const { user } = useAuth();
  const { trackEvent, events } = useAnalytics();
  
  const tokenSymbol = useWalletSymbol ? '₱' : 'PZPNY';

  // Send tokens mutation
  const sendTokensMutation = useMutation({
    mutationFn: async ({ recipient, amount }: { recipient: string; amount: number }) => {
      const response = await api.post('/tokens/send', {
        to_username: recipient.replace('@', ''),
        amount,
      });
      return { data: response.data, recipientName: recipient };
    },
    onSuccess: (data) => {
      trackEvent(events.TOKEN_TRANSFER, {
        userId: user?.telegram_id,
        type: 'send',
        amount: data.data.data.amount_sent,
        fee: data.data.data.fee,
        recipient: data.data.data.recipient
      });
      toast.success(`Sent ${data.data.data.amount_sent.toLocaleString()} tokens to @${data.data.data.recipient}!`);
      if (data.data.data.fee > 0) {
        toast(`Transaction fee: ${data.data.data.fee.toLocaleString()} tokens (1%)`, {
          style: {
            background: '#1E3A8A',
            color: '#FFFFFF',
            border: '1px solid #3B82F6',
          },
        });
      }
      toast.success(`@${data.data.data.recipient} received ${data.data.data.amount_received.toLocaleString()} tokens`);
      onClose();
      refreshUser();
    },
    onError: (error: any) => {
      console.error('[SEND TOKENS ERROR]', error);
      toast.error(error.response?.data?.message || 'Failed to send tokens');
    },
  });

  const handleRecipientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setRecipient(value);
    setError('');
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAmount(value);
    setError('');
  };

  const setPercentageAmount = (percentage: number) => {
    if (!user?.tokens) {
      setError('No tokens available');
      return;
    }
    const calculatedAmount = Math.floor(user.tokens * percentage).toString();
    setAmount(calculatedAmount);
    setError('');
  };

  const handleSend = () => {
    const parsedAmount = parseInt(amount, 10);

    if (!recipient) {
      setError('Please enter a recipient username');
      return;
    }

    if (!amount || parsedAmount <= 0 || isNaN(parsedAmount)) {
      setError('Amount must be greater than zero');
      return;
    }

    if (parsedAmount > (user?.tokens || 0)) {
      setError('Insufficient balance');
      return;
    }

    const cleanUsername = recipient.startsWith('@') ? recipient.substring(1) : recipient;
    sendTokensMutation.mutate({ recipient: cleanUsername, amount: parsedAmount });
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-16 h-16 mx-auto bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center mb-3">
          <Send className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-blue-400 text-xl font-bold">Send Tokens</h3>
        <p className="text-gray-400">Transfer tokens to another user</p>
      </div>

      <div className="space-y-4 mt-4">
        <div>
          <label htmlFor="send-recipient" className="text-white text-sm font-medium mb-1 block">
            Recipient Username
          </label>
          <div className="relative">
            <input
              id="send-recipient"
              type="text"
              value={recipient}
              onChange={handleRecipientChange}
              className={`w-full bg-gray-800/80 text-white rounded-lg p-3 border ${
                error && !recipient
                  ? 'border-red-500 focus:ring-2 focus:ring-red-500/30'
                  : 'border-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50'
              }`}
              placeholder="username"
              spellCheck="false"
              autoCapitalize="none"
              autoComplete="off"
            />
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Enter the username of the recipient (e.g., @username)
          </p>
        </div>

        <div className="mt-3">
          <label htmlFor="send-amount" className="text-white text-sm font-medium mb-1 block">
            Amount to Send
          </label>
          <div className="flex mt-1">
            <input
              id="send-amount"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={handleAmountChange}
              className={`flex-1 bg-gray-800/80 text-white rounded-l-lg p-3 border ${
                error && (!amount || parseInt(amount) <= 0)
                  ? 'border-red-500 focus:ring-2 focus:ring-red-500/30'
                  : 'border-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50'
              }`}
              placeholder="0"
              min="1"
              max={user?.tokens || 0}
              autoComplete="off"
            />
            <div className="flex flex-row">
              <button
                type="button"
                onClick={() => setPercentageAmount(0.1)}
                className="bg-gradient-to-r from-blue-500/80 to-blue-600/80 hover:from-blue-500 hover:to-blue-600 text-white px-3 py-2 font-medium transition-colors"
              >
                10%
              </button>
              <button
                type="button"
                onClick={() => setPercentageAmount(0.5)}
                className="bg-gradient-to-r from-blue-600/80 to-blue-700/80 hover:from-blue-600 hover:to-blue-700 text-white px-3 py-2 font-medium transition-colors"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() => setPercentageAmount(1)}
                className="bg-gradient-to-r from-blue-700/80 to-blue-800/80 hover:from-blue-700 hover:to-blue-800 text-white px-3 py-2 rounded-r-lg font-medium transition-colors"
              >
                MAX
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Available: {(user?.tokens || 0).toLocaleString()} {tokenSymbol}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-3 mt-3">
          <p className="text-red-400 text-sm flex items-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            {error}
          </p>
        </div>
      )}

      <div className="bg-gray-800/50 rounded-2xl p-4 border border-blue-500/30 mt-3">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">Amount:</span>
            <span className="text-white">{(parseInt(amount) || 0).toLocaleString()} {tokenSymbol}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Fee:</span>
            <span className={user?.is_premium ? 'text-yellow-400' : 'text-white'}>
              {user?.is_premium ? 0 : Math.ceil((parseInt(amount) || 0) * 0.01).toLocaleString()} {tokenSymbol}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Recipient will receive:</span>
            <span className="text-green-400 font-bold">
              {((parseInt(amount) || 0) - (user?.is_premium ? 0 : Math.ceil((parseInt(amount) || 0) * 0.01))).toLocaleString()} {tokenSymbol}
            </span>
          </div>
        </div>
        {user?.is_premium && (
          <p className="text-yellow-400 text-xs mt-2 flex items-center justify-center">
            <Crown className="w-3 h-3 mr-1" />
            No fees for Premium users!
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleSend}
        disabled={
          !recipient ||
          !amount ||
          parseInt(amount) <= 0 ||
          parseInt(amount) > (user?.tokens || 0) ||
          sendTokensMutation.isPending
        }
        className={`w-full font-bold py-4 rounded-xl transition-colors duration-200 ${
          recipient &&
          amount &&
          parseInt(amount) > 0 &&
          parseInt(amount) <= (user?.tokens || 0) &&
          !sendTokensMutation.isPending
            ? 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-lg hover:shadow-xl'
            : 'bg-gray-700 text-gray-400 cursor-not-allowed'
        }`}
      >
        {sendTokensMutation.isPending ? (
          <span className="flex items-center justify-center">
            <svg
              className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            SENDING...
          </span>
        ) : (
          <span className="flex items-center justify-center">
            <Send className="w-5 h-5 mr-2" />
            SEND TOKENS
          </span>
        )}
      </button>
    </div>
  );
};