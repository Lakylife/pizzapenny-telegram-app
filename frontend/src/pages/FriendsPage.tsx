import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { 
  Copy, Check, Gift, UserPlus, Crown, Star,
  QrCode, Twitter, Facebook,
  MessageCircle, UserCheck, Zap, Award
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import { api } from '../utils/api';
import toast from 'react-hot-toast';

interface Friend {
  id: number;
  username: string;
  avatar: string;  
  level: number;
  tokens: number;
  is_premium: boolean;
  referred_date: string;
  earnings_generated: number;
  pending_claim_amount: number;
  is_active: boolean;
  last_active: string;
  referred_count: number;
}

interface ReferralStats {
  total_referrals: number;
  active_referrals: number;
  total_earnings: number;
  pending_rewards: number;
  tier_level: number;
  tier_name: string;
  next_tier_referrals: number;
  next_tier_level: number;
  next_tier_xp: number;
  commissionRate: number;
}

interface ReferralTier {
  level: number;
  name: string;
  required_referrals: number;
  commission_rate: number;
  color: string;
  icon: React.ReactNode;
}

const Medal = ({ className }: { className?: string }) => (
  <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
  </svg>
);

const Diamond = ({ className }: { className?: string }) => (
  <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 3H18L22 9L12 21L2 9L6 3Z" />
  </svg>
);

export const FriendsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [showQrCode, setShowQrCode] = useState(false);
  const [activeTab, setActiveTab] = useState<'friends' | 'invites'>('friends');
  const { on, off } = useSocket();

  const referralLink = `https://t.me/pizzapenybot?start=${user?.referral_code || ''}`;

  // Fetch friends list
  const { data: friends = [] } = useQuery<Friend[]>({
    queryKey: ['friends'],
    queryFn: async () => {
      const response = await api.get('/friends');
      return response.data.map((friend: any) => ({
        id: friend.id,
        username: friend.username,
        avatar: friend.avatar || '🧑‍🦲',
        level: friend.level || 1,
        tokens: friend.tokens || 0,
        is_premium: friend.is_premium || false,
        referred_date: friend.created_at || friend.referredBy,
        earnings_generated: friend.earnings_generated || 0,
        pending_claim_amount: friend.pending_claim_amount || 0,
        is_active: friend.last_sync_at && new Date(friend.last_sync_at) > new Date(Date.now() - 24 * 60 * 60 * 1000),
        last_active: friend.last_sync_at,
        referred_count: friend.referred_count || 0,
      }));
    },
    enabled: !!user,
  });

  // Fetch referral stats
  const { data: stats, refetch: refetchStats } = useQuery<ReferralStats>({
    queryKey: ['referral-stats'],
    queryFn: async () => {
      const response = await api.get('/friends/referral-stats');
      const statsData = response.data.data || response.data;

      const activeReferrals =
        statsData.activeReferrals ||
        friends.filter(
          (friend) =>
            friend.last_active &&
            new Date(friend.last_active) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).length;

      let pendingRewards = Math.floor(statsData.pendingRewards) || 0;
      if (isNaN(pendingRewards)) pendingRewards = 0;

      return {
        total_referrals: statsData.totalReferrals || 0,
        active_referrals: activeReferrals,
        total_earnings: Math.floor(statsData.totalBonus) || 0,
        pending_rewards: pendingRewards,
        tier_level: statsData.tierLevel || 1,
        tier_name: statsData.tierName || 'Bronze',
        next_tier_referrals: statsData.nextTierReferrals || 5,
        next_tier_level: statsData.nextTierLevel || 3,
        next_tier_xp: statsData.nextTierXP || 1000,
        commissionRate: statsData.commissionRate || 5,
      };
    },
    enabled: !!user,
  });

  const claimRewardsMutation = useMutation({
    mutationFn: async (claimAll: boolean = false) => {
      const response = await api.post('/friends/claim-rewards', { claimAll });
      return response.data;
    },
    onSuccess: (response) => {
      if (response.success && response.data.tokens_claimed > 0) {
        const message = response.data.claimed_all
          ? `Claimed ALL ${response.data.tokens_claimed} 🍕 from your referrals!`
          : `Claimed ${response.data.tokens_claimed} 🍕 from recent activity!`;
        toast.success(message);

        // Optimistically update the referral stats
        queryClient.setQueryData(['referral-stats'], (old: ReferralStats | undefined) => {
          if (!old) return old;
          return {
            ...old,
            pending_rewards: 0,
            total_earnings: old.total_earnings + response.data.tokens_claimed,
          };
        });

        // Invalidate and refetch
        queryClient.invalidateQueries({ queryKey: ['referral-stats'] });
        queryClient.invalidateQueries({ queryKey: ['user'] });
        queryClient.invalidateQueries({ queryKey: ['friends'] });
        refetchStats();
        refreshUser();
      } else {
        toast('No rewards available to claim at this time', {
          icon: '🔔',
          style: {
            background: '#3b82f6',
            color: '#fff',
          },
        });

        // Set pending rewards to 0
        queryClient.setQueryData(['referral-stats'], (old: ReferralStats | undefined) => {
          if (!old) return old;
          return {
            ...old,
            pending_rewards: 0,
          };
        });
      }
    },
    onError: (error: any) => {
      console.error('Error claiming referral rewards:', error);
      const errorMessage = error.response?.data?.message || 'Failed to claim rewards';
      toast.error(errorMessage);
      queryClient.invalidateQueries({ queryKey: ['referral-stats'] });
    },
  });

  const handleClaimRewards = (claimAll: boolean = false) => {
    claimRewardsMutation.mutate(claimAll);
  };

  const getReferralTiers = (): ReferralTier[] => [
    { level: 1, name: 'Bronze', required_referrals: 0, commission_rate: 5, color: 'orange', icon: <Medal className="w-5 h-5" /> },
    { level: 2, name: 'Silver', required_referrals: 5, commission_rate: 7, color: 'gray', icon: <Medal className="w-5 h-5" /> },
    { level: 3, name: 'Gold', required_referrals: 15, commission_rate: 10, color: 'yellow', icon: <Medal className="w-5 h-5" /> },
    { level: 4, name: 'Platinum', required_referrals: 50, commission_rate: 12, color: 'purple', icon: <Crown className="w-5 h-5" /> },
    { level: 5, name: 'Diamond', required_referrals: 100, commission_rate: 15, color: 'cyan', icon: <Diamond className="w-5 h-5" /> },
  ];

  // Listen for real-time referral commission updates
  useEffect(() => {
    const handleReferralCommission = (data: any) => {
      console.log('Received referral commission:', data);

      toast.success(`🎉 Earned ${data.amount} 🍕 from referral!`, {
        duration: 4000,
        style: {
          background: '#10b981',
          color: '#fff',
        },
      });

      queryClient.invalidateQueries({ queryKey: ['referral-stats'] });
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      refreshUser();
    };

    on('referral:commission', handleReferralCommission);
    return () => {
      off('referral:commission', handleReferralCommission);
    };
  }, [on, off, queryClient, refreshUser]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast.success('Referral link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = (platform: string) => {
    const message = `Join PizzaPenny and earn rewards! Use my referral code: ${user?.referral_code || user?.telegram_id || ''}`;
    const encodedMessage = encodeURIComponent(message);
    const encodedLink = encodeURIComponent(referralLink);

    switch (platform) {
      case 'telegram':
        window.open(`https://t.me/share/url?url=${encodedLink}&text=${encodedMessage}`);
        break;
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?text=${encodedMessage}&url=${encodedLink}`);
        break;
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedLink}`);
        break;
      case 'whatsapp':
        window.open(`https://wa.me/?text=${encodedMessage}%20${encodedLink}`);
        break;
    }
  };

  const referralTiers = getReferralTiers();

  const getCurrentTier = () => {
    if (!stats) return referralTiers[0];
    return referralTiers.find(tier => tier.level === stats.tier_level) || referralTiers[0];
  };

  const getNextTier = () => {
    if (!stats) return referralTiers[1];
    const currentIndex = referralTiers.findIndex(tier => tier.level === stats.tier_level);
    return referralTiers[currentIndex + 1] || null;
  };

  const currentTier = getCurrentTier();
  const nextTier = getNextTier();

  // Function to get responsive font size based on number length
  const getResponsiveFontSize = (number: number) => {
    const numberString = number.toLocaleString();
    const length = numberString.length;
    
    if (length <= 3) return 'text-3xl';      // 0-999
    if (length <= 5) return 'text-2xl';      // 1,000-99,999  
    if (length <= 7) return 'text-xl';       // 100,000-9,999,999
    if (length <= 9) return 'text-lg';       // 10,000,000-999,999,999
    return 'text-base';                      // 1,000,000,000+
  };

  // Default stats for rendering when data is not yet available
  const defaultStats: ReferralStats = {
    total_referrals: 0,
    active_referrals: 0,
    total_earnings: 0,
    pending_rewards: 0,
    tier_level: 1,
    tier_name: 'Bronze',
    next_tier_referrals: 5,
    next_tier_level: 3,
    next_tier_xp: 1000,
    commissionRate: 5,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0F1419] to-[#1A0E2E] text-white overflow-x-hidden">
      <div className="px-4 py-6 overflow-x-hidden">
        <div className="max-w-md mx-auto overflow-x-hidden">
          {/* Header */}
          <div className="mb-6 text-center">
            <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent">
              Friends & Referrals
            </h1>

            {/* Referral Stats Card */}
            <div className="bg-gradient-to-r from-purple-600/10 to-blue-600/10 backdrop-blur-md rounded-2xl p-5 border border-purple-600/20">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className={`p-3 rounded-xl bg-${currentTier.color}-500/20 border border-${currentTier.color}-500/30`}>
                    {currentTier.icon}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">{stats?.tier_name || currentTier.name} Tier</h3>
                    <p className="text-sm text-gray-400">{stats?.commissionRate || currentTier.commission_rate}% commission</p>
                  </div>
                </div>
              </div>

              {/* Total Earnings Summary */}
              <div className="mb-4 bg-gradient-to-r from-yellow-800/30 to-orange-700/30 rounded-xl p-4 border border-yellow-600/20">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-yellow-400" />
                      Total Earnings
                    </h3>
                    <p className="text-sm text-gray-400">From all your referrals</p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <span className={`${getResponsiveFontSize(stats?.total_earnings || 0)} font-bold text-yellow-400`}>
                        {(stats?.total_earnings || 0).toLocaleString()}
                      </span>
                      <span className="text-orange-400 text-2xl">🍕</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress to next tier */}
              {nextTier && (
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Progress to {nextTier.name}</span>
                    <span className="text-cyan-400">
                      {(stats || defaultStats).total_referrals}/{(stats || defaultStats).next_tier_referrals}
                    </span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-cyan-500 to-blue-600 h-2 rounded-full transition-all duration-500"
                      style={{ 
                        width: `${Math.min(100, ((stats || defaultStats).total_referrals / (stats || defaultStats).next_tier_referrals) * 100)}%` 
                      }}
                    />
                  </div>
                  {/* Show level and XP requirements */}
                  {(stats?.next_tier_level && stats?.next_tier_xp) && (
                    <div className="mt-2 text-xs text-gray-400">
                      Also needed: Level {(stats || defaultStats).next_tier_level} + {(stats || defaultStats).next_tier_xp.toLocaleString()} XP
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="text-center bg-black/20 rounded-xl p-3">
                  <p className="text-2xl font-bold text-green-400">
                    {(stats || defaultStats).active_referrals}
                  </p>
                  <p className="text-sm text-gray-400">Active (24h)</p>
                </div>
                <div className="text-center bg-black/20 rounded-xl p-3">
                  <p className="text-2xl font-bold text-orange-400">
                    {(stats || defaultStats).total_referrals}
                  </p>
                  <p className="text-sm text-gray-400">Total Referrals</p>
                </div>
              </div>

              {/* Pending Rewards Card */}
              {stats && stats.pending_rewards > 0 && (
                <div className="rounded-xl p-4 border bg-gradient-to-r from-green-800/30 to-emerald-700/30 border-green-600/40 animate-pulse">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-bold text-white flex items-center gap-2">
                        <Gift className="w-5 h-5 text-green-400" />
                        Pending Rewards
                      </h3>
                      <p className="text-sm text-gray-400">Earnings ready to claim!</p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <p className="text-2xl font-bold text-green-400">{stats.pending_rewards}</p>
                        <span className="text-orange-400 text-lg">🍕</span>
                      </div>
                    </div>
                  </div>

                  {/* Claim button */}
                  <div className="grid grid-cols-1 gap-2 mt-2">
                    <button
                      onClick={() => handleClaimRewards(false)}
                      disabled={claimRewardsMutation.isPending || stats.pending_rewards === 0}
                      className={`w-full py-3 bg-gradient-to-r from-green-600 to-green-500 text-white rounded-xl font-bold transition-all transform flex items-center justify-center space-x-2
                        ${claimRewardsMutation.isPending || stats.pending_rewards === 0
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:from-green-500 hover:to-green-400 hover:scale-105'}`}
                    >
                      <Award className="w-5 h-5" />
                      <span>Claim {stats.pending_rewards} 🍕</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Referral Link Section */}
          <div className="mb-6">
            <div className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-5 border border-gray-700/20">
              <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
                <Gift className="w-5 h-5 text-cyan-400" />
                <span>Your Referral Link</span>
              </h3>

              <div className="mb-4">
                <div className="flex items-center justify-center space-x-3">
                  <button
                    onClick={handleCopyLink}
                    className="text-cyan-400 font-mono font-bold text-2xl hover:text-cyan-300 transition-colors cursor-pointer px-6 py-3 bg-gray-700/50 rounded-xl"
                    title="Click to copy referral link"
                  >
                    {user?.referral_code?.toUpperCase() || 'Loading...'}
                  </button>
                  <div className={`p-3 rounded-lg transition-all duration-300 ${
                    copied 
                      ? 'bg-green-600 text-white' 
                      : 'bg-cyan-600 text-white'
                  }`}>
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </div>
                </div>
                <p className="text-center text-sm text-gray-400 mt-2">Click to copy full link</p>
              </div>

              {/* Share buttons */}
              <div className="grid grid-cols-4 gap-3">
                <button
                  onClick={() => handleShare('telegram')}
                  className="flex flex-col items-center p-3 bg-blue-500/20 hover:bg-blue-500/30 rounded-xl transition-colors"
                >
                  <MessageCircle className="w-6 h-6 text-blue-400 mb-1" />
                  <span className="text-xs">Telegram</span>
                </button>
                <button
                  onClick={() => handleShare('twitter')}
                  className="flex flex-col items-center p-3 bg-sky-500/20 hover:bg-sky-500/30 rounded-xl transition-colors"
                >
                  <Twitter className="w-6 h-6 text-sky-400 mb-1" />
                  <span className="text-xs">Twitter</span>
                </button>
                <button
                  onClick={() => handleShare('facebook')}
                  className="flex flex-col items-center p-3 bg-blue-600/20 hover:bg-blue-600/30 rounded-xl transition-colors"
                >
                  <Facebook className="w-6 h-6 text-blue-500 mb-1" />
                  <span className="text-xs">Facebook</span>
                </button>
                <button
                  onClick={() => handleShare('whatsapp')}
                  className="flex flex-col items-center p-3 bg-green-600/20 hover:bg-green-600/30 rounded-xl transition-colors"
                >
                  <MessageCircle className="w-6 h-6 text-green-400 mb-1" />
                  <span className="text-xs">WhatsApp</span>
                </button>
              </div>

              {/* QR Code button */}
              <button
                onClick={() => setShowQrCode(!showQrCode)}
                className="w-full mt-4 py-3 bg-purple-600/20 hover:bg-purple-600/30 rounded-xl flex items-center justify-center space-x-2 transition-colors"
              >
                <QrCode className="w-5 h-5 text-purple-400" />
                <span>{showQrCode ? 'Hide' : 'Show'} QR Code</span>
              </button>

              {/* QR Code display */}
              {showQrCode && (
                <div className="mt-4 flex justify-center">
                  <div className="bg-white p-4 rounded-xl">
                    <QRCodeSVG
                      value={referralLink}
                      size={192}
                      level="H"
                      includeMargin={true}
                      fgColor="#000000"
                      bgColor="#FFFFFF"
                    />
                    <p className="text-center text-xs text-gray-600 mt-2">
                      Scan to join PizzaPenny
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex space-x-4 mb-6">
            <button
              onClick={() => setActiveTab('friends')}
              className={`flex-1 py-3 rounded-xl font-semibold transition-all ${
                activeTab === 'friends'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white'
                  : 'bg-gray-700 text-gray-400'
              }`}
            >
              Friends ({friends.length})
            </button>
            <button
              onClick={() => setActiveTab('invites')}
              className={`flex-1 py-3 rounded-xl font-semibold transition-all ${
                activeTab === 'invites'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white'
                  : 'bg-gray-700 text-gray-400'
              }`}
            >
              Invites
            </button>
          </div>

          {/* Content based on active tab */}
          {activeTab === 'friends' ? (
            <div className="space-y-4">
              {friends.length === 0 ? (
                <div className="text-center py-8">
                  <UserPlus className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400 text-lg font-medium">No friends yet</p>
                  <p className="text-gray-500 text-sm mt-2">
                    Share your referral link to invite friends
                  </p>
                </div>
              ) : (
                friends.map(friend => (
                  <div 
                    key={friend.id}
                    className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-4 border border-gray-700/20"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5">
                            <div className="w-full h-full rounded-full bg-[#0F1419] flex items-center justify-center overflow-hidden">
                              {friend.avatar && friend.avatar.startsWith('http') ? (
                                <img 
                                  src={friend.avatar} 
                                  alt={friend.username}
                                  className="w-full h-full object-cover rounded-full"
                                  onError={(e) => {
                                    // Fallback to emoji if image fails to load
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling!.style.display = 'flex';
                                  }}
                                />
                              ) : null}
                              <span 
                                className="text-xl"
                                style={{ display: friend.avatar && friend.avatar.startsWith('http') ? 'none' : 'flex' }}
                              >
                                {friend.avatar && !friend.avatar.startsWith('http') ? friend.avatar : '🧑‍🦲'}
                              </span>
                            </div>
                          </div>
                          {friend.is_active && (
                            <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-[#0F1419]" />
                          )}
                        </div>
                        <div>
                          <h4 className="font-semibold flex items-center space-x-2">
                            <span>{friend.username}</span>
                            {friend.is_premium && (
                              <Crown className="w-4 h-4 text-yellow-400" />
                            )}
                          </h4>
                          <p className="text-sm text-gray-400">
                            Level {friend.level} • {new Date(friend.referred_date).toLocaleDateString('cs-CZ', { day: '2-digit', month: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <span className="text-lg font-bold text-green-400">
                            {Math.floor(friend.earnings_generated || 0)}
                          </span>
                          <span className="text-orange-400">🍕</span>
                        </div>
                        <p className="text-xs text-gray-400">Referrals: {friend.referred_count || 0}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Bonus rewards for inviting */}
              <div className="bg-gradient-to-r from-yellow-600/10 to-orange-600/10 backdrop-blur-md rounded-2xl p-5 border border-yellow-600/20">
                <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
                  <Award className="w-5 h-5 text-yellow-400" />
                  <span>Invitation Rewards</span>
                </h3>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <UserCheck className="w-5 h-5 text-green-400" />
                      <div>
                        <p className="font-medium">Friend joins</p>
                        <p className="text-sm text-gray-400">Instant reward</p>
                      </div>
                    </div>
                    <span className="text-green-400 font-bold">+100 🍕</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Star className="w-5 h-5 text-yellow-400" />
                      <div>
                        <p className="font-medium">Friend reaches level 5</p>
                        <p className="text-sm text-gray-400">Level bonus</p>
                      </div>
                    </div>
                    <span className="text-yellow-400 font-bold">+500 🍕</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Zap className="w-5 h-5 text-purple-400" />
                      <div>
                        <p className="font-medium">Friend goes premium</p>
                        <p className="text-sm text-gray-400">Premium bonus</p>
                      </div>
                    </div>
                    <span className="text-purple-400 font-bold">+1,000 🍕</span>
                  </div>
                </div>
              </div>

              {/* How it works */}
              <div className="bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-5 border border-gray-700/20">
                <h3 className="text-lg font-bold mb-4">How it works</h3>

                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold">1</span>
                    </div>
                    <div>
                      <h4 className="font-semibold">Share your link</h4>
                      <p className="text-sm text-gray-400">
                        Send your unique referral link to friends
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold">2</span>
                    </div>
                    <div>
                      <h4 className="font-semibold">Friend joins</h4>
                      <p className="text-sm text-gray-400">
                        They sign up using your referral code
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold">3</span>
                    </div>
                    <div>
                      <h4 className="font-semibold">Earn rewards</h4>
                      <p className="text-sm text-gray-400">
                        Get {currentTier.commission_rate}% of their earnings forever
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};