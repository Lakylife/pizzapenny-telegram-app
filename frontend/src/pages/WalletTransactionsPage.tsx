// new_app/frontend/src/pages/WalletTransactionsPage.tsx
import React, { useState, useEffect } from 'react';
import { History, ArrowUpRight, ArrowDownLeft, Clock, CheckCircle, AlertCircle, ExternalLink, Plus, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import { useQuery } from '@tanstack/react-query';
import { api } from '../utils/api';

interface Transaction {
  id: string;
  type: 'send' | 'receive' | 'mining' | 'bridge';
  amount: number;
  address: string;
  timestamp: string;
  status: 'completed' | 'pending' | 'failed';
  hash?: string;
  fee?: number;
}

export const WalletTransactionsPage: React.FC = () => {
  const { user } = useAuth();
  const { hasBlockchainWallet, loading: walletLoading } = useBlockchainWallet();
  
  // All hooks must be called before any conditional returns
  const { data: transactions, isLoading } = useQuery<Transaction[]>({
    queryKey: ['blockchain-transactions'],
    queryFn: async () => {
      try {
        const response = await api.get('/wallet/transactions');
        return response.data.data || [];
      } catch (error) {
        console.error('Error fetching transactions:', error);
        return [];
      }
    },
    enabled: !!user && hasBlockchainWallet && !walletLoading,
    refetchInterval: 30000
  });

  // Show loading state while checking blockchain wallet
  if (walletLoading) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-gray-800/50 border border-gray-600/30 rounded-2xl p-6">
            <Loader2 className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
            <h2 className="text-xl font-bold text-white mb-2">Loading Wallet</h2>
            <p className="text-gray-400">
              Checking your blockchain wallet status...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Check if user has blockchain wallet
  if (!hasBlockchainWallet) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-red-600/10 border border-red-600/20 rounded-2xl p-6">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Blockchain Wallet Required</h2>
            <p className="text-gray-400 mb-4">
              You need to create or import a ₱ blockchain wallet to view transaction history.
            </p>
            <button
              onClick={() => window.location.href = '/wallet'}
              className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold py-3 px-6 rounded-xl transition-colors flex items-center justify-center mx-auto"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Blockchain Wallet
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getTransactionIcon = (type: string, amount: number) => {
    switch (type) {
      case 'send':
        return <ArrowUpRight className="w-5 h-5 text-red-400" />;
      case 'receive':
        return <ArrowDownLeft className="w-5 h-5 text-green-400" />;
      case 'mining':
        return <div className="w-5 h-5 bg-yellow-400/20 rounded flex items-center justify-center">⛏️</div>;
      case 'bridge':
        return <div className="w-5 h-5 bg-blue-400/20 rounded flex items-center justify-center">🌉</div>;
      default:
        return amount > 0 ? <ArrowDownLeft className="w-5 h-5 text-green-400" /> : <ArrowUpRight className="w-5 h-5 text-red-400" />;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-400" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const formatAddress = (address: string) => {
    if (!address) return 'Unknown';
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  };

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 8
    }).format(Math.abs(amount));
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="max-w-md mx-auto relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-10 left-10 w-72 h-72 rounded-full blur-3xl opacity-20" />
          <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full blur-3xl opacity-20" />
        </div>

        <div className="relative z-10">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-600 bg-clip-text text-transparent mb-2">
              Transaction History
            </h1>
            <p className="text-gray-400">Your ₱ blockchain transaction history</p>
          </div>

          {/* Transactions List */}
          <div className="space-y-4">
            {transactions && transactions.length > 0 ? (
              transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-4 border border-gray-700/20"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gray-700/50 rounded-full flex items-center justify-center">
                        {getTransactionIcon(tx.type, tx.amount)}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <p className="font-medium text-white capitalize">{tx.type}</p>
                          {getStatusIcon(tx.status)}
                        </div>
                        <p className="text-sm text-gray-400">
                          {tx.type === 'send' ? 'To' : 'From'}: {formatAddress(tx.address)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(tx.timestamp).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold ${
                        tx.type === 'send' ? 'text-red-400' : 'text-green-400'
                      }`}>
                        {tx.type === 'send' ? '-' : '+'}{formatAmount(tx.amount)} ₱
                      </p>
                      {tx.fee && tx.fee > 0 && (
                        <p className="text-xs text-gray-400">
                          Fee: {formatAmount(tx.fee)} ₱
                        </p>
                      )}
                    </div>
                  </div>
                  
                  {tx.hash && (
                    <div className="mt-3 pt-3 border-t border-gray-700/50">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">Transaction Hash:</span>
                        <button
                          onClick={() => window.open(`https://explorer.pizzapenny.com/tx/${tx.hash}`, '_blank')}
                          className="flex items-center space-x-1 text-xs text-cyan-400 hover:text-cyan-300"
                        >
                          <span>{formatAddress(tx.hash)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-700/50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <History className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">No Transactions Yet</h3>
                <p className="text-gray-400 text-sm">
                  Your transaction history will appear here once you start using your wallet.
                </p>
              </div>
            )}
          </div>

          {/* Summary Card */}
          {transactions && transactions.length > 0 && (
            <div className="mt-6 bg-gradient-to-r from-blue-600/10 to-cyan-600/10 backdrop-blur-md rounded-2xl p-4 border border-blue-600/20">
              <h3 className="text-sm font-medium text-gray-300 mb-3">Transaction Summary</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center">
                  <p className="text-lg font-bold text-green-400">
                    {transactions.filter(tx => tx.type === 'receive' || tx.type === 'mining').length}
                  </p>
                  <p className="text-xs text-gray-400">Received</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-red-400">
                    {transactions.filter(tx => tx.type === 'send').length}
                  </p>
                  <p className="text-xs text-gray-400">Sent</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-blue-400">
                    {transactions.filter(tx => tx.status === 'pending').length}
                  </p>
                  <p className="text-xs text-gray-400">Pending</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletTransactionsPage;