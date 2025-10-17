// frontend/src/pages/ShopPageStars.tsx
import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { api } from '../utils/api';
import { ShoppingCart, Star, TrendingUp, TrendingDown, Search, Clock, Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { telegramStarsService } from '../services/telegramStarsService';

interface TokenListing {
  id: number;
  seller_id: number;
  seller_username: string;
  seller_avatar: string;
  seller_level: number;
  seller_is_premium: boolean;
  amount: number;
  price_stars: number; // Price in Stars instead of TON
  price_per_token: number;
  status: 'active' | 'sold' | 'cancelled';
  created_at: string;
  updated_at: string;
}

interface MarketStats {
  total_volume: number;
  total_listings: number;
  average_price: number;
  lowest_price: number;
  highest_price: number;
  price_change_24h: number;
}

interface CreateListingData {
  amount: number;
  price_stars: number;
}

interface PurchaseData {
  listing_id: number;
  payment_url?: string;
}

export const ShopPageStars: React.FC = () => {
  const { user } = useAuth();
  const [showCreateListing, setShowCreateListing] = useState(false);
  const [selectedListing, setSelectedListing] = useState<TokenListing | null>(null);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [amount, setAmount] = useState(0);
  const [priceStars, setPriceStars] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'price' | 'newest' | 'amount'>('newest');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'premium' | 'bulk'>('all');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const LISTING_FEE_STARS = 50; // Listing fee in Stars

  // Fetch market stats
  const { data: marketStats } = useQuery<MarketStats>({
    queryKey: ['market-stats-stars'],
    queryFn: async () => {
      const response = await api.get('/shop/stats-stars');
      return response.data;
    },
  });

  // Fetch listings
  const { data: listings = [], refetch: refetchListings } = useQuery<TokenListing[]>({
    queryKey: ['shop-listings-stars', sortBy, searchTerm],
    queryFn: async () => {
      const response = await api.get('/shop/listings-stars', {
        params: { sort: sortBy, search: searchTerm }
      });
      return response.data;
    },
  });

  // Fetch user's listings
  const { data: myListings = [] } = useQuery<TokenListing[]>({
    queryKey: ['my-listings-stars'],
    queryFn: async () => {
      const response = await api.get('/shop/my-listings-stars');
      return response.data;
    },
    enabled: !!user,
  });

  // Create listing mutation
  const createListingMutation = useMutation({
    mutationFn: async (data: CreateListingData & { paymentUrl?: string }) => {
      const response = await api.post('/shop/listings-stars', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Listing created successfully!');
      setShowCreateListing(false);
      setAmount(0);
      setPriceStars(0);
      refetchListings();
    },
    onError: () => {
      toast.error('Failed to create listing');
    },
  });

  // Purchase tokens mutation
  const purchaseMutation = useMutation({
    mutationFn: async (data: PurchaseData) => {
      const response = await api.post('/shop/purchase-stars', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Purchase successful!');
      setSelectedListing(null);
      setShowPurchaseModal(false);
      refetchListings();
    },
    onError: () => {
      toast.error('Failed to complete purchase');
    },
  });

  // Cancel listing mutation
  const cancelListingMutation = useMutation({
    mutationFn: async (listingId: number) => {
      const response = await api.delete(`/shop/listings-stars/${listingId}`);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Listing cancelled');
      refetchListings();
    },
    onError: () => {
      toast.error('Failed to cancel listing');
    },
  });

  const filteredListings = listings.filter(listing => {
    let matches = true;
    
    if (searchTerm) {
      matches = listing.seller_username.toLowerCase().includes(searchTerm.toLowerCase());
    }
    
    if (matches && categoryFilter !== 'all') {
      if (categoryFilter === 'premium') {
        matches = listing.seller_is_premium;
      } else if (categoryFilter === 'bulk') {
        matches = listing.amount >= 10000;
      }
    }
    
    return matches;
  });

  const handleCreateListing = async () => {
    if (!telegramStarsService.isAvailable()) {
      toast.error('Telegram Stars payments are not available');
      return;
    }
    if (amount < 100) {
      toast.error('Minimum listing amount is 100 tokens');
      return;
    }
    if (priceStars < 10) {
      toast.error('Minimum price is 10 Stars');
      return;
    }
    if (amount > (user?.tokens || 0)) {
      toast.error('Insufficient tokens');
      return;
    }

    setIsProcessing(true);
    try {
      // Pay listing fee with Stars
      const result = await telegramStarsService.openInvoice({
        title: 'Shop Listing Fee',
        description: `Create a listing for ${amount} PZPNY tokens`,
        payload: JSON.stringify({
          type: 'shop_listing',
          amount,
          price: priceStars,
          userId: user?.id
        }),
        currency: 'XTR',
        prices: [{
          label: 'Listing Fee',
          amount: LISTING_FEE_STARS
        }]
      });

      if (result.status === 'paid') {
        // Create listing after payment
        await createListingMutation.mutateAsync({
          amount,
          price_stars: priceStars,
          paymentUrl: result.url
        });
      } else if (result.status === 'cancelled') {
        toast.error('Payment cancelled');
      } else {
        toast.error('Payment failed');
      }
    } catch (error) {
      console.error('Listing creation error:', error);
      toast.error('Failed to create listing');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurchase = async (listing: TokenListing) => {
    if (!telegramStarsService.isAvailable()) {
      toast.error('Telegram Stars payments are not available');
      return;
    }
    if (listing.seller_id === user?.id) {
      toast.error('Cannot buy your own listing');
      return;
    }
    
    setSelectedListing(listing);
    setShowPurchaseModal(true);
  };
  
  const confirmPurchase = async () => {
    if (!selectedListing) return;
    
    setIsProcessing(true);
    try {
      // Pay with Stars
      const result = await telegramStarsService.openInvoice({
        title: 'Buy PZPNY Tokens',
        description: `Purchase ${selectedListing.amount.toLocaleString()} PZPNY tokens from ${selectedListing.seller_username}`,
        payload: JSON.stringify({
          type: 'shop_purchase',
          listingId: selectedListing.id,
          userId: user?.id
        }),
        currency: 'XTR',
        prices: [{
          label: `${selectedListing.amount.toLocaleString()} PZPNY`,
          amount: selectedListing.price_stars
        }]
      });

      if (result.status === 'paid') {
        // Process token transfer after payment
        await purchaseMutation.mutateAsync({ 
          listing_id: selectedListing.id,
          payment_url: result.url
        });
      } else if (result.status === 'cancelled') {
        toast.error('Payment cancelled');
      } else {
        toast.error('Payment failed');
      }
    } catch (error) {
      console.error('Purchase error:', error);
      toast.error('Failed to complete purchase');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white">
      <div className="max-w-7xl mx-auto p-4">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Token Marketplace</h1>
          <p className="text-gray-400">Buy and sell tokens with Telegram Stars</p>
        </div>

        {/* Market Stats */}
        {marketStats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
              <p className="text-gray-400 text-sm">Total Volume</p>
              <p className="text-xl font-bold">{(marketStats.total_volume || 0).toLocaleString()}</p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
              <p className="text-gray-400 text-sm">Active Listings</p>
              <p className="text-xl font-bold">{marketStats.total_listings || 0}</p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
              <p className="text-gray-400 text-sm">Avg Price</p>
              <div className="text-xl font-bold flex items-center">
                <Star className="w-4 h-4 text-yellow-400 mr-1" />
                {Number(marketStats.average_price || 0).toFixed(2)}
              </div>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
              <p className="text-gray-400 text-sm">24h Change</p>
              <p className={`text-xl font-bold flex items-center ${
                (marketStats.price_change_24h || 0) >= 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {(marketStats.price_change_24h || 0) >= 0 ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                {Math.abs(Number(marketStats.price_change_24h || 0)).toFixed(2)}%
              </p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
              <p className="text-gray-400 text-sm">Your Balance</p>
              <p className="text-xl font-bold text-cyan-400">{(user?.tokens || 0).toLocaleString()}</p>
            </div>
          </div>
        )}

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search by username..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-xl focus:border-cyan-500 transition-colors"
              />
            </div>
            <button
              onClick={() => setShowCreateListing(true)}
              className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Create Listing</span>
              <div className="flex items-center space-x-1 text-sm">
                <Star className="w-4 h-4 text-yellow-300" />
                <span>{LISTING_FEE_STARS}</span>
              </div>
            </button>
          </div>
          
          <div className="flex flex-wrap gap-3">
            <div className="flex rounded-xl bg-gray-800 border border-gray-700 p-1">
              <button
                onClick={() => setCategoryFilter('all')}
                className={`px-4 py-2 rounded-lg transition-all ${
                  categoryFilter === 'all' ? 'bg-cyan-600 text-white' : 'text-gray-400'
                }`}
              >
                All Listings
              </button>
              <button
                onClick={() => setCategoryFilter('premium')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-1 ${
                  categoryFilter === 'premium' ? 'bg-cyan-600 text-white' : 'text-gray-400'
                }`}
              >
                <Crown className="w-4 h-4" />
                <span>Premium</span>
              </button>
              <button
                onClick={() => setCategoryFilter('bulk')}
                className={`px-4 py-2 rounded-lg transition-all ${
                  categoryFilter === 'bulk' ? 'bg-cyan-600 text-white' : 'text-gray-400'
                }`}
              >
                Bulk (10k+)
              </button>
            </div>
            
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'price' | 'newest' | 'amount')}
              className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 focus:border-cyan-500 transition-colors"
            >
              <option value="newest">Newest First</option>
              <option value="price">Lowest Price</option>
              <option value="amount">Highest Amount</option>
            </select>
          </div>
        </div>

        {/* Listings Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {filteredListings.map((listing) => (
            <div
              key={listing.id}
              className="bg-gray-800/50 rounded-xl p-6 border border-gray-700 hover:border-cyan-500 transition-all duration-300"
            >
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5">
                  <div className="w-full h-full rounded-full bg-[#0F1419] overflow-hidden flex items-center justify-center">
                    {listing.seller_avatar ? (
                      <img src={listing.seller_avatar} alt={listing.seller_username} className="w-full h-full object-cover" />
                    ) : (
                      <img src="/logotype.png" alt="PizzaPenny" className="w-8 h-8 object-contain" />
                    )}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <p className="font-bold">{listing.seller_username}</p>
                    {listing.seller_is_premium && <Crown className="w-4 h-4 text-yellow-400" />}
                  </div>
                  <p className="text-sm text-gray-400">Level {listing.seller_level}</p>
                </div>
              </div>

              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-400">Amount</span>
                  <span className="text-xl font-bold">{listing.amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-400">Total Price</span>
                  <span className="text-xl font-bold text-cyan-400 flex items-center">
                    <Star className="w-4 h-4 text-yellow-400 mr-1" />
                    {listing.price_stars}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Price per Token</span>
                  <span className="text-sm text-green-400">{Number(listing.price_per_token).toFixed(4)} ⭐</span>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center text-gray-400 text-sm">
                  <Clock className="w-4 h-4 mr-1" />
                  {new Date(listing.created_at).toLocaleDateString()}
                </div>
              </div>

              {listing.seller_id === user?.id ? (
                <button
                  onClick={() => cancelListingMutation.mutate(listing.id)}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-all duration-300"
                >
                  Cancel Listing
                </button>
              ) : (
                <button
                  onClick={() => handlePurchase(listing)}
                  className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-3 rounded-xl transition-all duration-300 flex items-center justify-center space-x-2"
                >
                  <ShoppingCart className="w-5 h-5" />
                  <span>Buy Tokens</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {/* My Listings */}
        {myListings.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-4">My Listings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myListings.map((listing) => (
                <div
                  key={listing.id}
                  className="bg-gray-800/50 rounded-xl p-6 border border-purple-700"
                >
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-gray-400">Amount</span>
                      <span className="text-xl font-bold">{listing.amount.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-gray-400">Total Price</span>
                      <span className="text-xl font-bold text-cyan-400 flex items-center">
                        <Star className="w-4 h-4 text-yellow-400 mr-1" />
                        {listing.price_stars}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-gray-400">Status</span>
                      <span className={`font-bold ${
                        listing.status === 'active' ? 'text-green-400' :
                        listing.status === 'sold' ? 'text-blue-400' :
                        'text-gray-400'
                      }`}>
                        {listing.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  {listing.status === 'active' && (
                    <button
                      onClick={() => cancelListingMutation.mutate(listing.id)}
                      className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-all duration-300"
                    >
                      Cancel Listing
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create Listing Modal */}
        {showCreateListing && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[999999]">
            <div className="bg-gray-900 rounded-2xl p-6 max-w-md w-full border border-gray-700">
              <h3 className="text-2xl font-bold mb-6">Create Token Listing</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Amount of Tokens
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    min="100"
                    max={user?.tokens || 0}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 focus:border-cyan-500 transition-colors"
                    placeholder="Minimum 100 tokens"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Available: {user?.tokens.toLocaleString()} tokens
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Total Price (Stars)
                  </label>
                  <div className="relative">
                    <Star className="absolute left-3 top-1/2 transform -translate-y-1/2 text-yellow-400 w-5 h-5" />
                    <input
                      type="number"
                      value={priceStars}
                      onChange={(e) => setPriceStars(Number(e.target.value))}
                      min="10"
                      step="10"
                      className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-xl focus:border-cyan-500 transition-colors"
                      placeholder="Minimum 10 Stars"
                    />
                  </div>
                  {amount > 0 && priceStars > 0 && (
                    <p className="text-sm text-green-400 mt-1">
                      Price per token: {(priceStars / amount).toFixed(4)} Stars
                    </p>
                  )}
                </div>

                <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400">Listing fee</span>
                    <span className="text-white flex items-center">
                      <Star className="w-4 h-4 text-yellow-400 mr-1" />
                      {LISTING_FEE_STARS}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400">Platform fee (5%)</span>
                    <span className="text-white flex items-center">
                      <Star className="w-4 h-4 text-yellow-400 mr-1" />
                      {Math.ceil(priceStars * 0.05)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">You will receive</span>
                    <span className="text-cyan-400 font-bold flex items-center">
                      <Star className="w-4 h-4 text-yellow-400 mr-1" />
                      {Math.floor(priceStars * 0.95)}
                    </span>
                  </div>
                  {user?.is_premium && (
                    <p className="text-yellow-400 text-xs mt-2 text-center">
                      <Crown className="w-3 h-3 inline mr-1" />
                      Premium users get 50% platform fee discount!
                    </p>
                  )}
                </div>
              </div>

              <div className="flex space-x-4 mt-6">
                <button
                  onClick={() => setShowCreateListing(false)}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-xl transition-all duration-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateListing}
                  disabled={amount < 100 || priceStars < 10 || isProcessing}
                  className={`flex-1 font-bold py-3 rounded-xl transition-all duration-300 ${
                    amount >= 100 && priceStars >= 10 && !isProcessing
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white'
                      : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {isProcessing ? 'Processing...' : 'Create Listing'}
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Purchase Modal */}
        {showPurchaseModal && selectedListing && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[999999]">
            <div className="bg-gray-900 rounded-2xl p-6 max-w-md w-full border border-gray-700">
              <h3 className="text-2xl font-bold mb-6">Complete Purchase</h3>
              
              <div className="space-y-4">
                <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5">
                      <div className="w-full h-full rounded-full bg-[#0F1419] overflow-hidden flex items-center justify-center">
                        {selectedListing.seller_avatar || '🍕'}
                      </div>
                    </div>
                    <div>
                      <p className="font-bold">{selectedListing.seller_username}</p>
                      <p className="text-sm text-gray-400">Level {selectedListing.seller_level}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Amount</span>
                      <span className="text-white font-bold">{selectedListing.amount.toLocaleString()} PZPNY</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Price</span>
                      <span className="text-cyan-400 font-bold flex items-center">
                        <Star className="w-4 h-4 text-yellow-400 mr-1" />
                        {selectedListing.price_stars}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Per token</span>
                      <span className="text-green-400">{selectedListing.price_per_token.toFixed(4)} ⭐</span>
                    </div>
                  </div>
                </div>
                
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
                  <div className="flex items-start space-x-2">
                    <Star className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-blue-400 font-medium">Telegram Stars Payment</p>
                      <p className="text-sm text-gray-300 mt-1">
                        You will pay {selectedListing.price_stars} Stars for {selectedListing.amount.toLocaleString()} PZPNY tokens.
                        The transaction is secure and instant.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-4 mt-6">
                <button
                  onClick={() => setShowPurchaseModal(false)}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-xl transition-all duration-300"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmPurchase}
                  disabled={isProcessing}
                  className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-3 rounded-xl transition-all duration-300 flex items-center justify-center space-x-2"
                >
                  <Star className="w-5 h-5" />
                  <span>{isProcessing ? 'Processing...' : `Pay ${selectedListing.price_stars} Stars`}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};