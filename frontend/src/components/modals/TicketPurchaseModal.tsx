import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../utils/api';
import { FaTicketAlt, FaCoins, FaExclamationTriangle } from 'react-icons/fa';
import { FullscreenModal } from '../FullscreenModal';
import Loading from '../Loading';

interface TicketPurchaseModalProps {
  onClose: () => void;
}

interface TicketInfo {
  tickets: number;
  max_tickets: number;
  time_until_refresh: number;
  refresh_interval_seconds: number;
  can_refresh: boolean;
  is_premium: boolean;
  level: number;
  level_bonus: string;
  refresh_bonus: string;
}

interface UserProfile {
  tokens: number;
}

const TICKETS_PER_PURCHASE = [1, 3, 5, 10];
const TOKENS_PER_TICKET = 50;

export default function TicketPurchaseModal({ onClose }: TicketPurchaseModalProps) {
  const queryClient = useQueryClient();
  const [selectedAmount, setSelectedAmount] = useState(1);
  const [error, setError] = useState<string | null>(null);

  // Fetch ticket info
  const { data: ticketInfo, isLoading: ticketsLoading } = useQuery<{ data: TicketInfo }>({
    queryKey: ['tickets'],
    queryFn: async () => {
      const response = await api.get('/games/tickets');
      return response.data;
    }
  });

  // Fetch user profile for token balance
  const { data: profileData, isLoading: profileLoading } = useQuery<{ data: UserProfile }>({
    queryKey: ['profile'],
    queryFn: async () => {
      const response = await api.get('/user/profile');
      return response.data;
    }
  });

  // Purchase tickets mutation
  const purchaseMutation = useMutation({
    mutationFn: async (amount: number) => {
      const response = await api.post('/games/tickets/purchase', { amount });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      setError(null);
      onClose();
    },
    onError: (error: any) => {
      setError(error.response?.data?.message || 'Failed to purchase tickets');
    }
  });

  // Refresh tickets mutation
  const refreshMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/games/tickets/refresh');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setError(null);
    },
    onError: (error: any) => {
      setError(error.response?.data?.message || 'Failed to refresh tickets');
    }
  });

  if (ticketsLoading || profileLoading) {
    return (
      <FullscreenModal isOpen={true} onClose={onClose} title="Purchase Tickets">
        <Loading />
      </FullscreenModal>
    );
  }

  const tickets = ticketInfo?.data;
  const userTokens = profileData?.data?.tokens || 0;
  const tokenCost = selectedAmount * TOKENS_PER_TICKET;
  const canAfford = userTokens >= tokenCost;

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  return (
    <FullscreenModal isOpen={true} onClose={onClose} title="🎟️ Game Tickets">
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Current Ticket Status */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <FaTicketAlt className="text-purple-400 text-xl" />
                <span className="text-gray-300">Your Tickets</span>
              </div>
              <div className="text-2xl font-bold text-white">
                {tickets?.tickets || 0} / {tickets?.max_tickets || 5}
              </div>
            </div>
            
            {tickets && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-400">
                  <span>{tickets.level_bonus}</span>
                  {tickets.is_premium && <span className="text-yellow-400">Premium</span>}
                </div>
                {tickets.can_refresh ? (
                  <button
                    onClick={() => refreshMutation.mutate()}
                    disabled={refreshMutation.isPending}
                    className="w-full py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                  >
                    {refreshMutation.isPending ? 'Refreshing...' : 'Refresh Tickets (Free)'}
                  </button>
                ) : (
                  <div className="text-center text-gray-400">
                    Next refresh in: {formatTime(tickets.time_until_refresh)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Purchase Options */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center space-x-2">
              <FaCoins className="text-yellow-400" />
              <span>Purchase Tickets</span>
            </h3>
            
            <div className="grid grid-cols-2 gap-3">
              {TICKETS_PER_PURCHASE.map((amount) => {
                const cost = amount * TOKENS_PER_TICKET;
                const isSelected = selectedAmount === amount;
                
                return (
                  <button
                    key={amount}
                    onClick={() => setSelectedAmount(amount)}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      isSelected
                        ? 'border-purple-500 bg-purple-500/20'
                        : 'border-gray-700 hover:border-gray-600'
                    }`}
                  >
                    <div className="text-2xl font-bold text-white mb-1">
                      {amount} {amount === 1 ? 'Ticket' : 'Tickets'}
                    </div>
                    <div className="text-sm text-gray-400">
                      {cost} PZPNY
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cost Summary */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">Selected:</span>
              <span className="text-white font-semibold">
                {selectedAmount} {selectedAmount === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">Cost:</span>
              <span className="text-white font-semibold">{tokenCost} PZPNY</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Your Balance:</span>
              <span className={`font-semibold ${canAfford ? 'text-green-400' : 'text-red-400'}`}>
                {userTokens} PZPNY
              </span>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-500/20 border border-red-500 rounded-lg p-3 flex items-center space-x-2">
              <FaExclamationTriangle className="text-red-400" />
              <span className="text-red-300 text-sm">{error}</span>
            </div>
          )}

          {/* Premium Hint */}
          {!tickets?.is_premium && (
            <div className="bg-yellow-500/20 border border-yellow-500 rounded-lg p-3">
              <p className="text-yellow-300 text-sm">
                💎 Premium users get +5 max tickets and 2-hour refresh time!
              </p>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-gray-800 space-y-3">
          <button
            onClick={() => purchaseMutation.mutate(selectedAmount)}
            disabled={!canAfford || purchaseMutation.isPending}
            className={`w-full py-3 rounded-lg font-semibold transition-all ${
              canAfford
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-gray-700 text-gray-400 cursor-not-allowed'
            } disabled:opacity-50`}
          >
            {purchaseMutation.isPending ? 'Purchasing...' : 
             !canAfford ? 'Not Enough Tokens' : 
             `Purchase ${selectedAmount} ${selectedAmount === 1 ? 'Ticket' : 'Tickets'}`}
          </button>
          
          <button
            onClick={onClose}
            className="w-full py-3 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </FullscreenModal>
  );
}