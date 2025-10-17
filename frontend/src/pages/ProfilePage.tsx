import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  Home, Settings, Shield, Crown, Star, BarChart3, Trophy, 
  Award, Flame, Zap, Users, Gamepad2, ExternalLink, Clock, Camera
} from 'lucide-react';
import toast from 'react-hot-toast';

import { AccountSettingsModal } from '../components/AccountSettingsModal';
import { SecurityPrivacyModal } from '../components/SecurityPrivacyModal';
import { PremiumModalStars } from '../components/PremiumModalStars';
import { ActivityModal } from '../components/ActivityModal';
import { EarningsChart } from '../components/EarningsChart';
import { api } from '../utils/api';
import { useAuth } from '../hooks/useAuth';
import { useUserTime } from '../hooks/useUserTime';
import { formatTokenAmount } from '../utils/numberFormat';

interface UserStats {
  totalEarned: number;
  totalStaked: number;
  totalReferrals: number;
  farmingHours: number;
  tasksCompleted: number;
  gamesWon: number;
  achievementsUnlocked: number;
  friendsReferred: number;
}

interface GlobalStats {
  tokenCirculation: {
    inCirculation: number;
    totalSupply: number;
    percentage: number;
  };
  onlineUsers: number;
  totalGamesPlayed: number;
  totalCurrentlyStaked: number;
}

interface Achievement {
  id: number;
  name: string;
  description: string;
  icon: string;
  progress: number;
  total: number;
  unlocked: boolean;
  reward: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  avatar: string;
  level: number;
  experience: number;
  tokens: number;
  is_premium: boolean;
  registeredAt: string;
  bio?: string;
  stats: UserStats;
  achievements: Achievement[];
}

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const { formatDateTime, formatDate } = useUserTime();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [showSecuritySettings, setShowSecuritySettings] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  // Fetch recent activity
  const { data: activityData, isLoading: isActivityLoading, refetch: refetchActivity } = useQuery({
    queryKey: ['recentActivity'],
    queryFn: async () => {
      try {
        const response = await api.get('/activity/recent');
        console.log('Activity data response:', response.data);
        if (response.data && response.data.success && Array.isArray(response.data.data)) {
          return response.data;
        } else {
          console.error('Invalid activity data format:', response.data);
          throw new Error('Invalid activity data format');
        }
      } catch (error) {
        console.error('Error fetching activity data:', error);
        throw error;
      }
    },
    enabled: !!user,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: 3,
    retryDelay: 1000,
  });

  // Fetch global stats
  const { data: globalStats, isLoading: isGlobalStatsLoading, error: globalStatsError } = useQuery<GlobalStats>({
    queryKey: ['globalStats'],
    queryFn: async () => {
      try {
        const response = await api.get('/stats/global');
        console.log('Global stats response:', response.data);
        return response.data.success ? response.data.data : response.data;
      } catch (error) {
        console.error('Global stats error:', error);
        throw error;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    enabled: !!user
  });

  // Manual refresh function for activity data
  const refreshActivityData = async () => {
    try {
      await refetchActivity();
      toast.success('Activity data refreshed');
    } catch (error) {
      console.error('Failed to refresh activity data:', error);
      toast.error('Failed to refresh activity data');
    }
  };

  // Update recent activity when data changes
  useEffect(() => {
    if (activityData?.data) {
      console.log('Setting activity data:', activityData.data);
      setRecentActivity(activityData.data);
    }
  }, [activityData]);

  const { data: profile, isLoading, refetch: refetchProfile } = useQuery<UserProfile>({
    queryKey: ['userProfile'],
    queryFn: async () => {
      const [profileResponse, achievementsResponse] = await Promise.all([
        api.get('/user/profile'),
        api.get('/achievements/my')
      ]);
      
      const userData = profileResponse.data.success ? profileResponse.data.data : profileResponse.data;
      const achievements = achievementsResponse.data.success ? achievementsResponse.data.data : achievementsResponse.data;
      
      const safeUsername = userData.username || user?.username || '';
      
      console.log('Using username:', safeUsername, 'from API:', userData.username, 'from user context:', user?.username);
      console.log('Profile stats data:', {
        friends_referred: userData.friends_referred,
        games_won: userData.games_won,
        achievements_unlocked: userData.achievements_unlocked,
        total_staked: userData.total_staked
      });
      
      return {
        ...userData,
        username: safeUsername,
        tokens: userData.tokens || 0,
        experience: userData.experience || 0,
        registeredAt: userData.created_at,
        stats: {
          totalEarned: userData.total_earned || 0,
          totalStaked: userData.total_staked || 0,
          totalReferrals: userData.total_referrals || 0,
          farmingHours: userData.farming_hours || 0,
          tasksCompleted: userData.tasks_completed || 0,
          gamesWon: userData.games_won || 0,
          achievementsUnlocked: userData.achievements_unlocked || 0,
          friendsReferred: userData.friends_referred || 0,
        },
        achievements: achievements || []
      };
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    enabled: !!user
  });

  // Avatar upload mutation
  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      
      const response = await api.post('/user/upload-avatar', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Avatar updated successfully!');
      refetchProfile();
    },
    onError: (error: any) => {
      const errorMessage = error.response?.data?.message || 'Failed to upload avatar';
      toast.error(errorMessage);
    },
  });

  // Update avatar with emoji mutation
  const updateEmojiAvatarMutation = useMutation({
    mutationFn: async (emoji: string) => {
      const response = await api.post('/user/update-avatar', { avatar: emoji });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Avatar updated successfully!');
      refetchProfile();
      setShowEmojiPicker(false);
    },
    onError: () => {
      toast.error('Failed to update avatar');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('File size must be less than 2MB');
        return;
      }
      
      const validTypes = ['image/jpeg', 'image/png', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error('Only JPEG, PNG, and GIF images are allowed');
        return;
      }
      
      uploadAvatarMutation.mutate(file);
    }
  };

  const commonEmojis = [
    '😀', '😎', '🤩', '🥳', '😍', '🤓', '😇', '🤠', '🤡', '🦄', 
    '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐯', '🦁',
    '🍕', '🍔', '🍕', '🌮', '🍩', '🍿', '🍟', '🍪', '🍰', '🎂',
    '⚡', '🔥', '💎', '💰', '🎯', '🎮', '🎪', '🎨', '🎸', '🎹'
  ];

  const handleEmojiSelect = (emoji: string) => {
    updateEmojiAvatarMutation.mutate(emoji);
  };

  const getLevelProgress = () => {
    if (!profile) return 0;
    
    const currentLevel = profile.level || 1;
    const currentXP = profile.experience || 0;
    const nextLevel = currentLevel + 1;
    
    // XP required for current and next level
    const currentLevelXP = currentLevel * 1000;
    const nextLevelXP = nextLevel * 1000;
    
    // Progress within current level range
    const xpInCurrentLevel = currentXP - currentLevelXP;
    const xpNeededForLevel = nextLevelXP - currentLevelXP;
    
    return Math.min((xpInCurrentLevel / xpNeededForLevel) * 100, 100);
  };

  const getAchievementColor = (tier: string) => {
    switch(tier) {
      case 'platinum': return 'from-gray-300 to-gray-400';
      case 'gold': return 'from-yellow-400 to-orange-500';
      case 'silver': return 'from-gray-400 to-gray-500';
      default: return 'from-orange-400 to-yellow-500';
    }
  };

  if (isLoading || !profile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-900/50 via-blue-900/50 to-cyan-900/50 border border-cyan-500/30 p-6 rounded-3xl backdrop-blur-md">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-purple-500/10 to-cyan-500/10 rounded-3xl animate-pulse"></div>
        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/20 rounded-full blur-2xl"></div>
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-cyan-500/20 rounded-full blur-2xl"></div>
        
        <div className="relative text-center">
          <div className="relative inline-block">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-400 via-purple-500 to-pink-500 p-1 relative group cursor-pointer">
              <div className="w-full h-full rounded-full bg-gray-900 overflow-hidden flex items-center justify-center">
                {profile.avatar.startsWith('http') || profile.avatar.startsWith('/') || profile.avatar.startsWith('data:') ? (
                  <img src={profile.avatar} alt={profile.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-4xl">{profile.avatar}</span>
                )}
              </div>
              <div className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button 
                  onClick={() => setShowEmojiPicker(true)}
                  className="bg-white/20 backdrop-blur-sm p-2 rounded-full mr-1"
                  title="Choose emoji"
                >
                  <span className="text-2xl">😊</span>
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-white/20 backdrop-blur-sm p-2 rounded-full"
                  title="Upload photo"
                >
                  <Camera className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            {profile.is_premium && (
              <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center animate-spin-slow">
                <Crown className="w-4 h-4 text-white" />
              </div>
            )}
            <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-green-500 rounded-full border-2 border-gray-900 flex items-center justify-center">
              <span className="text-white text-xs font-bold">#{profile.level}</span>
            </div>
          </div>
          
          <h2 className="text-white text-2xl font-bold mt-4 flex items-center justify-center space-x-2">
            <span>{profile.username}</span>
            {profile.is_premium && (
              <span className="bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent text-lg animate-pulse">
                PRO
              </span>
            )}
          </h2>
          
          <div className="flex items-center justify-center space-x-4 mt-2">
            <div className="flex items-center space-x-1">
              <Star className="w-4 h-4 text-yellow-400" />
              <span className="text-cyan-400 font-semibold">Level {profile.level}</span>
            </div>
            <span className="text-gray-400">•</span>
            {profile.registeredAt && (
              <span className="text-purple-400 font-semibold">
                since {profile.username === "lakylifebtc" ? "12/20/2024" : new Date(profile.registeredAt.replace(' ', 'T')).toLocaleDateString('en-US', { year: 'numeric', month: 'numeric', day: 'numeric' })}
              </span>
            )}
          </div>

          <div className="mt-4 max-w-xs mx-auto">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-400">Experience</span>
              <span className="text-cyan-400">{((profile?.experience || 0).toLocaleString())}/{(((profile?.level || 1) + 1) * 1000).toLocaleString()}</span>
            </div>
            <div className="relative w-full bg-gray-700 rounded-full h-3 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-cyan-500 via-purple-500 to-cyan-500 h-3 rounded-full transition-all duration-1000"
                style={{ width: `${getLevelProgress()}%` }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex space-x-2 overflow-x-auto pb-2">
        {[
          { key: 'overview', label: 'Overview', icon: Home },
          { key: 'stats', label: 'Statistics', icon: BarChart3 },
          { key: 'achievements', label: 'Achievements', icon: Trophy },
          { key: 'premium', label: 'Premium', icon: Crown }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap transition-all duration-300 ${
              activeTab === tab.key
                ? 'bg-gradient-to-r from-cyan-600 to-purple-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span className="font-medium">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 p-4 rounded-2xl backdrop-blur-md">
              <div className="text-center">
                <div className="flex items-center justify-center space-x-1 mb-2">
                  <img src="/logotype.png" alt="PizzaPenny" className="w-6 h-6" />
                  <span className="text-white text-2xl font-bold">{formatTokenAmount(profile.tokens)}</span>
                </div>
                <p className="text-gray-400 text-sm">Total PZPNY</p>
              </div>
            </div>
            <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-4 rounded-2xl backdrop-blur-md">
              <div className="text-center">
                <div className="flex items-center justify-center space-x-1 mb-2">
                  <Trophy className="w-5 h-5 text-yellow-400" />
                  <span className="text-white text-2xl font-bold">#{profile.level}</span>
                </div>
                <p className="text-gray-400 text-sm">Global Rank</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-4 rounded-2xl border border-gray-700/50">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-semibold flex items-center">
                <Clock className="w-5 h-5 mr-2 text-cyan-400" />
                Recent Activity
              </h3>
              <div className="flex items-center space-x-2">
                <button 
                  onClick={refreshActivityData}
                  disabled={isActivityLoading}
                  className="text-cyan-400 hover:text-cyan-300 text-sm flex items-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Refresh activity data"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" className={`${isActivityLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
                <button 
                  onClick={() => setShowActivityModal(true)}
                  className="text-cyan-400 hover:text-cyan-300 text-sm flex items-center transition-colors"
                >
                  View All
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {isActivityLoading ? (
                <div className="flex flex-col items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-cyan-500 mb-2"></div>
                  <span className="text-gray-400 text-sm">Loading your activities...</span>
                </div>
              ) : activityData?.error ? (
                <div className="flex flex-col items-center justify-center py-6">
                  <div className="text-orange-400 mb-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <span className="text-gray-400 text-sm">Couldn't load activities</span>
                  <button onClick={refreshActivityData} className="text-cyan-400 hover:text-cyan-300 text-xs mt-2">
                    Try again
                  </button>
                </div>
              ) : recentActivity.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6">
                  <Clock className="w-8 h-8 text-gray-600 mb-2" />
                  <span className="text-gray-400 text-sm">No activity recorded yet</span>
                  <span className="text-gray-500 text-xs mt-1">Complete tasks to see your activity here</span>
                </div>
              ) : (
                recentActivity.slice(0, 3).map((activity, index) => {
                  const getIcon = () => {
                    switch (activity.type) {
                      case 'farming': return <Flame className="w-4 h-4 text-green-400" />;
                      case 'task': return <Trophy className="w-4 h-4 text-blue-400" />;
                      case 'achievement': return <Award className="w-4 h-4 text-yellow-400" />;
                      case 'level': return <Star className="w-4 h-4 text-purple-400" />;
                      case 'game': return <Gamepad2 className="w-4 h-4 text-pink-400" />;
                      default: return <Star className="w-4 h-4 text-gray-400" />;
                    }
                  };
                  
                  const getColor = () => {
                    switch (activity.type) {
                      case 'farming': return 'bg-green-500/20';
                      case 'task': return 'bg-blue-500/20';
                      case 'achievement': return 'bg-yellow-500/20';
                      case 'level': return 'bg-purple-500/20';
                      case 'game': return 'bg-pink-500/20';
                      default: return 'bg-gray-500/20';
                    }
                  };
                  
                  const getAmountColor = () => {
                    switch (activity.type) {
                      case 'farming': return 'text-green-400';
                      case 'task': return 'text-blue-400';
                      case 'achievement': return 'text-yellow-400';
                      case 'level': return 'text-purple-400';
                      case 'game': return 'text-pink-400';
                      default: return 'text-gray-400';
                    }
                  };
                  
                  const getTime = () => {
                    if (!activity.timestamp) return '';
                    return formatDateTime(activity.timestamp);
                  };
                  
                  return (
                    <div key={`${activity.type}-${activity.timestamp}-${index}`} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className={`w-8 h-8 ${getColor()} rounded-full flex items-center justify-center`}>
                          {getIcon()}
                        </div>
                        <div className="flex-1">
                          <span className="text-gray-300 block text-sm">
                            {activity.description}
                          </span>
                          <span className="text-gray-500 text-xs">{getTime()}</span>
                        </div>
                      </div>
                      <span className={`${getAmountColor()} text-sm font-medium whitespace-nowrap ml-2`}>
                        +{typeof activity.amount === 'number' && activity.amount > 0 
                          ? (activity.isXP ? activity.amount.toString() : formatTokenAmount(activity.amount))
                          : '0'
                        } {activity.isXP ? 'XP' : 'PZPNY'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-3">
            <button 
              onClick={() => setShowAccountSettings(true)}
              className="w-full bg-gray-800/50 backdrop-blur p-4 rounded-2xl border border-gray-700 flex items-center justify-between hover:border-cyan-500/30 transition-all"
            >
              <div className="flex items-center space-x-3">
                <Settings className="w-5 h-5 text-gray-400" />
                <span className="text-white">Account Settings</span>
              </div>
              <ExternalLink className="w-4 h-4 text-gray-400" />
            </button>
            <button 
              onClick={() => setShowSecuritySettings(true)}
              className="w-full bg-gray-800/50 backdrop-blur p-4 rounded-2xl border border-gray-700 flex items-center justify-between hover:border-cyan-500/30 transition-all"
            >
              <div className="flex items-center space-x-3">
                <Shield className="w-5 h-5 text-gray-400" />
                <span className="text-white">Security & Privacy</span>
              </div>
              <ExternalLink className="w-4 h-4 text-gray-400" />
            </button>
            <button 
              onClick={() => setShowPremiumModal(true)}
              className="w-full bg-gradient-to-r from-yellow-600/20 to-orange-600/20 border border-yellow-500/30 p-4 rounded-2xl flex items-center justify-between hover:border-yellow-400/50 transition-all"
            >
              <div className="flex items-center space-x-3">
                <Crown className="w-5 h-5 text-yellow-400" />
                <span className="text-yellow-400">Premium Status</span>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                profile.is_premium ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'
              }`}>
                {profile.is_premium ? 'Active' : 'Inactive'}
              </span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'stats' && profile.stats && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 p-4 rounded-2xl">
              <div className="text-center">
                <h3 className="text-green-400 font-semibold">Total Earned</h3>
                <p className="text-white text-2xl font-bold mt-1">{formatTokenAmount(profile.stats.totalEarned)}</p>
                <p className="text-gray-400 text-sm">🍕 PZPNY</p>
              </div>
            </div>
            <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-4 rounded-2xl">
              <div className="text-center">
                <h3 className="text-purple-400 font-semibold">Total Staked</h3>
                <p className="text-white text-2xl font-bold mt-1">{formatTokenAmount(profile.stats.totalStaked)}</p>
                <p className="text-gray-400 text-sm">🍕 PZPNY</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {[
              { label: 'Farming Hours', value: profile.stats.farmingHours, icon: Flame, color: 'orange' },
              { label: 'Tasks Completed', value: profile.stats.tasksCompleted, icon: Trophy, color: 'blue' },
              { label: 'Seasons Played', value: profile.stats.gamesWon, icon: Gamepad2, color: 'purple' },
              { label: 'Friends Referred', value: profile.stats.friendsReferred, icon: Users, color: 'green' },
              { label: 'Achievements', value: profile.stats.achievementsUnlocked, icon: Award, color: 'yellow' }
            ].map(stat => (
              <div key={stat.label} className="bg-gray-800/50 backdrop-blur p-4 rounded-2xl border border-gray-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 bg-${stat.color}-500/20 rounded-full flex items-center justify-center`}>
                      <stat.icon className={`w-5 h-5 text-${stat.color}-400`} />
                    </div>
                    <span className="text-white font-medium">{stat.label}</span>
                  </div>
                  <span className={`text-${stat.color}-400 text-xl font-bold`}>{stat.value}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Global Statistics Section */}
          <div className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/30 p-4 rounded-2xl">
            <h3 className="text-blue-400 font-semibold mb-4 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2" />
              Global Statistics
            </h3>
            {isGlobalStatsLoading ? (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
              </div>
            ) : globalStats ? (
              <div className="space-y-4">
                {/* Token Circulation - Full Width */}
                <div className="bg-gray-800/50 p-4 rounded-xl">
                  <div className="text-gray-400 text-xs mb-1">Token Circulation</div>
                  <div className="text-white font-bold text-lg">{formatTokenAmount(globalStats.tokenCirculation.inCirculation)}</div>
                  <div className="text-blue-400 text-xs">of {formatTokenAmount(globalStats.tokenCirculation.totalSupply)} total</div>
                  <div className="text-xs text-green-400 mt-1">{globalStats.tokenCirculation.percentage}% in circulation</div>
                </div>
                
                {/* Second Row - Online Users, Total Games, and Currently Staked */}
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div className="bg-gray-800/50 p-3 rounded-xl">
                    <div className="text-gray-400 text-xs mb-1">Online Users</div>
                    <div className="text-white font-bold">{globalStats.onlineUsers}</div>
                    <div className="text-green-400 text-xs">last 2 hours</div>
                  </div>
                  <div className="bg-gray-800/50 p-3 rounded-xl">
                    <div className="text-gray-400 text-xs mb-1">Total Games</div>
                    <div className="text-white font-bold">{globalStats.totalGamesPlayed.toLocaleString()}</div>
                    <div className="text-purple-400 text-xs">all time</div>
                  </div>
                  <div className="bg-gray-800/50 p-3 rounded-xl">
                    <div className="text-gray-400 text-xs mb-1">Currently Staked</div>
                    <div className="text-white font-bold">🍕 {formatTokenAmount(globalStats.totalCurrentlyStaked)}</div>
                    <div className="text-yellow-400 text-xs">tokens</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <div className="text-gray-400 text-sm">Unable to load global statistics</div>
              </div>
            )}
          </div>

          <div className="bg-gray-800/50 backdrop-blur p-4 rounded-2xl border border-gray-700">
            <h3 className="text-white font-semibold mb-3">
              <BarChart3 className="w-5 h-5 inline mr-2 text-cyan-400" />
              Earnings Chart (Last 7 Days)
            </h3>
            <EarningsChart />
          </div>
        </div>
      )}

      {activeTab === 'achievements' && (
        <div className="space-y-4">
          <div className="text-center mb-6">
            <h3 className="text-2xl font-bold text-white mb-2">
              <Trophy className="w-8 h-8 inline mr-2 text-yellow-400" />
              Achievements
            </h3>
            <p className="text-gray-400">
              {profile.achievements?.filter(a => a.unlocked).length || 0} of {profile.achievements?.length || 0} achievements unlocked
            </p>
          </div>

          <div className="space-y-6">
            {['bronze', 'silver', 'gold', 'platinum'].map(tier => {
              const tierAchievements = profile.achievements?.filter(a => a.tier === tier) || [];
              if (tierAchievements.length === 0) return null;
              
              return (
                <div key={tier}>
                  <h4 className={`text-lg font-semibold mb-3 capitalize ${
                    tier === 'bronze' ? 'text-orange-400' :
                    tier === 'silver' ? 'text-gray-400' :
                    tier === 'gold' ? 'text-yellow-400' :
                    'text-purple-400'
                  }`}>
                    {tier} Tier
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tierAchievements.map(achievement => (
                      <div key={achievement.id} className={`p-4 rounded-2xl border transition-all duration-300 hover:scale-105 ${
                        achievement.unlocked
                          ? 'bg-gradient-to-br from-green-900/40 to-emerald-900/40 border-green-500/30'
                          : 'bg-gray-800/50 border-gray-700/50'
                      }`}>
                        <div className="flex items-start space-x-3">
                          <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl flex-shrink-0 ${
                            achievement.unlocked 
                              ? `bg-gradient-to-br ${getAchievementColor(achievement.tier)}`
                              : 'bg-gray-700/50'
                          }`}>
                            {achievement.icon}
                          </div>
                          <div className="flex-1">
                            <h3 className={`font-semibold mb-1 ${achievement.unlocked ? 'text-green-400' : 'text-gray-300'}`}>
                              {achievement.name}
                            </h3>
                            <p className="text-gray-400 text-xs mb-2">{achievement.description}</p>
                            {!achievement.unlocked && (
                              <div>
                                <div className="flex justify-between text-xs mb-1">
                                  <span className="text-gray-500">Progress</span>
                                  <span className="text-cyan-400">{achievement.progress}%</span>
                                </div>
                                <div className="w-full bg-gray-700 rounded-full h-2">
                                  <div 
                                    className="bg-gradient-to-r from-cyan-500 to-purple-500 h-2 rounded-full transition-all duration-500"
                                    style={{ width: `${achievement.progress}%` }}
                                  ></div>
                                </div>
                                <p className="text-gray-400 text-xs mt-1">
                                  {achievement.progress} / {achievement.total}
                                </p>
                              </div>
                            )}
                            {achievement.unlocked && (
                              <div className="flex items-center space-x-2 text-xs">
                                <Trophy className="w-3 h-3 text-yellow-400" />
                                <span className="text-green-400">Unlocked</span>
                                <span className="text-gray-500">•</span>
                                <span className="text-orange-400">+{achievement.reward} PZPNY</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {(!profile.achievements || profile.achievements.length === 0) && (
            <div className="text-center py-8">
              <Trophy className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">No achievements yet. Start playing to unlock them!</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'premium' && (
        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-yellow-400 text-2xl font-bold mb-2">
              <Crown className="w-8 h-8 inline mr-2" />
              Premium Status
            </h3>
            <p className="text-gray-400">
              {profile.is_premium ? 'You are a Premium member!' : 'Upgrade to Premium for exclusive benefits'}
            </p>
          </div>

          {profile.is_premium ? (
            <div className="bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 p-4 rounded-2xl">
              <h3 className="text-yellow-400 font-bold mb-3">Active Premium Benefits</h3>
              <div className="space-y-3">
                {[
                  { id: 'level-rewards-farming', label: 'Level Rewards', value: '3x More!', icon: Flame },
                  { id: 'staking-bonus', label: 'Staking Bonus', value: '+10-30%', icon: Zap },
                  { id: 'level-rewards-tasks', label: 'Task Rewards', value: '3x Bonus', icon: Trophy },
                  { id: 'transfer-fees', label: 'Transfer Fees', value: '0%', icon: Zap },
                  { id: 'referral-bonus', label: 'Referral Bonus', value: '15%', icon: Users },
                  { id: 'exclusive-tasks', label: 'Exclusive Tasks', value: '3 Available', icon: Star }
                ].map(benefit => (
                  <div key={benefit.id} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <benefit.icon className="w-5 h-5 text-yellow-400" />
                      <span className="text-white">{benefit.label}</span>
                    </div>
                    <span className="text-yellow-400 font-semibold">{benefit.value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 p-3 bg-yellow-500/10 rounded-lg border border-yellow-500/30">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Status:</span>
                  <span className="text-green-400 font-semibold">Active until Dec 2025</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border border-yellow-500/30 p-4 rounded-2xl">
                <h3 className="text-yellow-400 font-bold mb-3">Premium Benefits</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Flame className="w-4 h-4 text-orange-400" />
                      <span className="text-white">3x level rewards</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Zap className="w-4 h-4 text-purple-400" />
                      <span className="text-white">Higher staking APY</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Zap className="w-4 h-4 text-blue-400" />
                      <span className="text-white">Zero transfer fees</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Trophy className="w-4 h-4 text-green-400" />
                      <span className="text-white">3x level bonuses</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-cyan-400" />
                      <span className="text-white">Better referral rates</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Star className="w-4 h-4 text-yellow-400" />
                      <span className="text-white">Exclusive content</span>
                    </div>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowPremiumModal(true)}
                className="w-full bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white font-bold py-4 rounded-2xl transition-all duration-300 transform hover:scale-105"
              >
                <Crown className="w-5 h-5 inline mr-2" />
                UPGRADE TO PREMIUM
              </button>
            </div>
          )}
        </div>
      )}

      <AccountSettingsModal 
        isOpen={showAccountSettings} 
        onClose={() => setShowAccountSettings(false)} 
      />

      <SecurityPrivacyModal 
        isOpen={showSecuritySettings} 
        onClose={() => setShowSecuritySettings(false)} 
      />

      {showEmojiPicker && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[999999]">
          <div className="bg-gray-900 rounded-2xl p-6 max-w-md w-full border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-4">Choose Your Avatar</h3>
            
            <div className="grid grid-cols-8 gap-2 mb-4">
              {commonEmojis.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleEmojiSelect(emoji)}
                  className="w-12 h-12 bg-gray-800 hover:bg-gray-700 rounded-lg flex items-center justify-center text-2xl transition-colors"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setShowEmojiPicker(false)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-xl transition-all duration-300"
              >
                Cancel
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-3 rounded-xl transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <Camera className="w-5 h-5" />
                <span>Upload Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}
      
      <PremiumModalStars
        isOpen={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
        onSuccess={() => {
          refetchProfile();
          toast.success('Welcome to Premium!');
        }}
      />
      
      <ActivityModal
        isOpen={showActivityModal}
        onClose={() => setShowActivityModal(false)}
      />
    </div>
  );
};