import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  Trophy, Info, Coins, Star, TrendingUp, Clock, Calendar, BarChart3, Zap
} from 'lucide-react';

import { api } from '../utils/api';
import { useAuth } from '../hooks/useAuth';

interface LeaderboardUser {
  id: number;
  userName: string;
  avatar: string;
  tokens: number;
  level: number;
  dailyEarnings: number;
  weeklyEarnings: number;
  monthlyEarnings: number;
  rank: number;
  badge?: string;
  isPremium: boolean;
}

export const LeaderboardPage: React.FC = () => {
  const { user } = useAuth();
  const [selectedFilter, setSelectedFilter] = useState<string>('tokens');
  const [selectedTimeFrame, setSelectedTimeFrame] = useState<string>('all-time');
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [seasonEndDate, setSeasonEndDate] = useState<Date | null>(null);

  const { data: leaderboard = [], isLoading } = useQuery<LeaderboardUser[]>({
    queryKey: ['leaderboard', selectedFilter, selectedTimeFrame],
    queryFn: async () => {
      const response = await api.get('/leaderboard', {
        params: {
          filter: selectedFilter,
          period: selectedTimeFrame
        }
      });
      
      // Handle both old array format and new object format
      const data = response.data.success ? response.data.data : 
                   Array.isArray(response.data) ? response.data : [];
      
      // Map the response to match our interface
      return data.map((user: any) => ({
        id: user.id,
        rank: user.rank,
        userName: user.username, // Map username to userName
        avatar: user.avatar || '🧑‍🦲',
        level: user.level,
        tokens: user.tokens,
        experience: user.experience,
        dailyEarnings: user.dailyEarnings || 0,
        weeklyEarnings: user.weeklyEarnings || user.dailyEarnings || 0,
        monthlyEarnings: user.monthlyEarnings || user.totalEarnings || 0,
        badge: user.badge,
        isPremium: user.isPremium || false
      }));
    },
  });

  // Fetch current season info
  const { data: seasonData } = useQuery({
    queryKey: ['current-season'],
    queryFn: async () => {
      const response = await api.get('/seasons/current');
      return response.data.data;
    },
    enabled: !!user,
  });





  const currentUserPosition = leaderboard.find(lUser => lUser.id === user?.id);

  const truncateUsername = (username: string, maxLength: number = 15) => {
    if (username.length <= maxLength) return username;
    return username.substring(0, maxLength - 3) + '...';
  };

  const getEarningsForPeriod = (lUser: LeaderboardUser) => {
    switch (selectedTimeFrame) {
      case 'weekly':
        return lUser.weeklyEarnings || lUser.dailyEarnings * 7;
      case 'monthly':
        return lUser.monthlyEarnings || lUser.dailyEarnings * 30;
      default:
        return lUser.dailyEarnings;
    }
  };


  // Helper functions for the new podium design
  const getCurrentValue = (lUser: LeaderboardUser) => {
    switch (selectedFilter) {
      case 'level':
        return lUser.level;
      case 'daily':
        return getEarningsForPeriod(lUser);
      default:
        return lUser.tokens;
    }
  };

  const getCurrentFilterDisplay = () => {
    switch (selectedFilter) {
      case 'level':
        return 'LEVEL';
      case 'daily':
        return 'TOKENS';
      default:
        return 'TOTAL';
    }
  };

  // Update season end date when season data loads
  useEffect(() => {
    if (seasonData?.endDate) {
      setSeasonEndDate(new Date(seasonData.endDate));
    }
  }, [seasonData]);

  useEffect(() => {
    if (!seasonEndDate) return;

    const updateCountdown = () => {
      const now = new Date().getTime();
      const distance = seasonEndDate.getTime() - now;
      
      if (distance < 0) {
        setTimeRemaining('Season Ended');
        return;
      }
      
      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      
      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m`);
      } else {
        setTimeRemaining(`${minutes}m`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 60000); // Update every minute
    
    return () => clearInterval(interval);
  }, [seasonEndDate]);

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent">
          Leaderboard
        </h1>
      </div>

      {/* User rank card */}
      {currentUserPosition && (
        <div className="bg-gradient-to-r from-purple-500/20 to-blue-500/20 border border-purple-500/30 p-4 rounded-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 p-0.5">
                <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center overflow-hidden">
                  {currentUserPosition.avatar.startsWith('http') || currentUserPosition.avatar.startsWith('/') || currentUserPosition.avatar.startsWith('data:') ? (
                    <img src={currentUserPosition.avatar} alt="Your avatar" className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span className="text-xl">{currentUserPosition.avatar}</span>
                  )}
                </div>
              </div>
              <div>
                <h3 className="text-white font-semibold">Your Position</h3>
                <p className="text-gray-400 text-sm">Keep climbing the ranks!</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-purple-400 text-2xl font-bold">#{currentUserPosition.rank}</div>
              <div className="flex items-center space-x-1">
                <span className="text-orange-400">🍕</span>
                <span className="text-white font-semibold text-sm">{currentUserPosition.tokens.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard filters */}
      <div className="flex justify-between items-center">
        {/* Sort by filters - Left side */}
        <div className="flex space-x-1 bg-gray-900/50 backdrop-blur-sm rounded-xl p-1 border border-gray-700/30">
          {[
            { key: 'tokens', icon: <Coins className="w-4 h-4" /> },
            { key: 'level', icon: <Star className="w-4 h-4" /> },
            { key: 'daily', icon: <TrendingUp className="w-4 h-4" /> }
          ].map(filter => (
            <button
              key={filter.key}
              onClick={() => setSelectedFilter(filter.key)}
              className={`p-2 rounded-lg transition-all duration-200 ${
                selectedFilter === filter.key
                  ? 'bg-cyan-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
              }`}
            >
              {filter.icon}
            </button>
          ))}
        </div>
        
        {/* Time period filters - Right side */}
        <div className="flex space-x-1 bg-gray-900/50 backdrop-blur-sm rounded-xl p-1 border border-gray-700/30">
          {[
            { key: 'all-time', icon: <Clock className="w-4 h-4" /> },
            { key: 'monthly', icon: <Calendar className="w-4 h-4" /> },
            { key: 'weekly', icon: <BarChart3 className="w-4 h-4" /> }
          ].map(filter => (
            <button
              key={filter.key}
              onClick={() => setSelectedTimeFrame(filter.key)}
              className={`p-2 rounded-lg transition-all duration-200 ${
                selectedTimeFrame === filter.key
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
              }`}
            >
              {filter.icon}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500 mx-auto"></div>
          <p className="text-gray-400 mt-4">Loading leaderboard...</p>
        </div>
      ) : (
        <>
          {/* Top 3 Winners - Podium Style */}
          <div className="bg-gradient-to-br from-purple-900/30 via-blue-900/30 to-indigo-900/30 backdrop-blur-md rounded-3xl p-6 border border-purple-500/20 mb-6 relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/5 via-transparent to-purple-500/5"></div>
            <div className="absolute top-0 left-0 w-32 h-32 bg-yellow-400/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 right-0 w-40 h-40 bg-purple-500/10 rounded-full blur-3xl"></div>
            
            <div className="relative">
              <h3 className="text-white font-bold text-xl mb-6 text-center flex items-center justify-center">
                <Trophy className="w-6 h-6 mr-3 text-yellow-400 animate-pulse" />
                <span className="bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 bg-clip-text text-transparent">
                  Hall of Champions
                </span>
                <Trophy className="w-6 h-6 ml-3 text-yellow-400 animate-pulse" />
              </h3>
              
              {/* Podium Layout */}
              <div className="flex items-end justify-center mb-4">
                {/* Left: 2nd place */}
                {leaderboard[1] && (
                  <div className="flex flex-col items-center w-24 mx-2">
                    {/* Avatar with medal */}
                    <div className="relative mb-5">
                      {/* Avatar with glow effect */}
                      <div className="relative w-16 h-16 rounded-full p-1 bg-gradient-to-r from-gray-300 via-slate-400 to-gray-300">
                        <div className="relative w-full h-full rounded-full bg-gray-900 flex items-center justify-center overflow-hidden">
                          {leaderboard[1].avatar.startsWith('http') || leaderboard[1].avatar.startsWith('/') || leaderboard[1].avatar.startsWith('data:') ? (
                            <img src={leaderboard[1].avatar} alt={leaderboard[1].userName} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            <span className="text-2xl">{leaderboard[1].avatar}</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Position badge */}
                      <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-gradient-to-br from-gray-300 to-gray-500 text-black">
                        2
                      </div>
                    </div>
                    
                    {/* Username */}
                    <div className="text-center mb-4">
                      <h4 className="font-bold text-xs leading-tight text-white">
                        {truncateUsername(leaderboard[1].userName, 15)}
                        {leaderboard[1].isPremium && (
                          <div className="text-yellow-400 text-xs mt-1">✨ PRO</div>
                        )}
                      </h4>
                    </div>
                    
                    {/* Podium */}
                    <div className="h-20 w-full rounded-t-xl flex flex-col items-center justify-center bg-gradient-to-t from-gray-600/40 to-gray-400/20 border-t-2 border-gray-400/50 transition-all duration-300 hover:scale-105">
                      <div className="text-center">
                        <div className="text-xs font-bold text-gray-300">
                          {getCurrentFilterDisplay()}
                        </div>
                        <div className="font-bold text-sm leading-tight text-white">
                          {getCurrentValue(leaderboard[1]).toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Lvl {leaderboard[1].level}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Center: 1st place */}
                {leaderboard[0] && (
                  <div className="flex flex-col items-center w-24 mx-3">
                    {/* Avatar with crown */}
                    <div className="relative mb-5">
                      {/* Crown for 1st place - shifted more left and lower */}
                      <div className="absolute -top-6 left-1/4 transform -translate-x-1/2 text-3xl animate-bounce z-10">
                        👑
                      </div>
                      
                      {/* Avatar with glow effect */}
                      <div className="relative w-16 h-16 rounded-full p-1 bg-gradient-to-r from-yellow-400 via-orange-500 to-yellow-400 animate-pulse">
                        {/* Glow effect for first place */}
                        <div className="absolute inset-0 rounded-full bg-yellow-400/30 animate-pulse blur-lg"></div>
                        
                        <div className="relative w-full h-full rounded-full bg-gray-900 flex items-center justify-center overflow-hidden">
                          {leaderboard[0].avatar.startsWith('http') || leaderboard[0].avatar.startsWith('/') || leaderboard[0].avatar.startsWith('data:') ? (
                            <img src={leaderboard[0].avatar} alt={leaderboard[0].userName} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            <span className="text-2xl">{leaderboard[0].avatar}</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Position badge */}
                      <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-gradient-to-br from-yellow-400 to-orange-500 text-black">
                        1
                      </div>
                    </div>
                    
                    {/* Username */}
                    <div className="text-center mb-4">
                      <h4 className="font-bold text-xs leading-tight text-yellow-400">
                        {truncateUsername(leaderboard[0].userName, 15)}
                        {leaderboard[0].isPremium && (
                          <div className="text-yellow-400 text-xs mt-1">✨ PRO</div>
                        )}
                      </h4>
                    </div>
                    
                    {/* Podium */}
                    <div className="h-28 w-full rounded-t-xl flex flex-col items-center justify-center bg-gradient-to-t from-yellow-600/40 to-yellow-400/20 border-t-2 border-yellow-400/50 transition-all duration-300 hover:scale-105">
                      <div className="text-center">
                        <div className="text-xs font-bold text-yellow-300">
                          {getCurrentFilterDisplay()}
                        </div>
                        <div className="font-bold text-sm leading-tight text-yellow-400">
                          {getCurrentValue(leaderboard[0]).toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Lvl {leaderboard[0].level}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Right: 3rd place */}
                {leaderboard[2] && (
                  <div className="flex flex-col items-center w-24 mx-2">
                    {/* Avatar with medal */}
                    <div className="relative mb-5">
                      {/* Avatar with glow effect */}
                      <div className="relative w-16 h-16 rounded-full p-1 bg-gradient-to-r from-orange-400 via-amber-500 to-orange-400">
                        <div className="relative w-full h-full rounded-full bg-gray-900 flex items-center justify-center overflow-hidden">
                          {leaderboard[2].avatar.startsWith('http') || leaderboard[2].avatar.startsWith('/') || leaderboard[2].avatar.startsWith('data:') ? (
                            <img src={leaderboard[2].avatar} alt={leaderboard[2].userName} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            <span className="text-2xl">{leaderboard[2].avatar}</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Position badge */}
                      <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-gradient-to-br from-orange-400 to-amber-500 text-black">
                        3
                      </div>
                    </div>
                    
                    {/* Username */}
                    <div className="text-center mb-4">
                      <h4 className="font-bold text-xs leading-tight text-white">
                        {truncateUsername(leaderboard[2].userName, 15)}
                        {leaderboard[2].isPremium && (
                          <div className="text-yellow-400 text-xs mt-1">✨ PRO</div>
                        )}
                      </h4>
                    </div>
                    
                    {/* Podium */}
                    <div className="h-16 w-full rounded-t-xl flex flex-col items-center justify-center bg-gradient-to-t from-orange-600/40 to-orange-400/20 border-t-2 border-orange-400/50 transition-all duration-300 hover:scale-105">
                      <div className="text-center">
                        <div className="text-xs font-bold text-gray-300">
                          {getCurrentFilterDisplay()}
                        </div>
                        <div className="font-bold text-sm leading-tight text-white">
                          {getCurrentValue(leaderboard[2]).toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Lvl {leaderboard[2].level}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Champions stats */}
              <div className="bg-black/20 rounded-xl p-3 border border-yellow-500/20">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-yellow-400 font-bold text-lg">{leaderboard[0]?.tokens.toLocaleString() || '0'}</div>
                    <div className="text-xs text-gray-400">Champion Tokens</div>
                  </div>
                  <div>
                    <div className="text-cyan-400 font-bold text-lg">{leaderboard[0]?.level || 0}</div>
                    <div className="text-xs text-gray-400">Highest Level</div>
                  </div>
                  <div>
                    <div className="text-purple-400 font-bold text-lg">{leaderboard.length}</div>
                    <div className="text-xs text-gray-400">Total Players</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Regular leaderboard continues below */}
          <div className="space-y-3">
            {leaderboard.slice(3).map((lUser) => (
              <div key={lUser.id} className="bg-gradient-to-r from-gray-800/40 to-gray-700/40 backdrop-blur-sm rounded-xl p-4 border border-gray-700/30 hover:border-cyan-500/30 transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {/* Rank */}
                    <div className="w-8 h-8 rounded-lg bg-gray-700/50 flex items-center justify-center text-sm font-bold text-gray-300">
                      {lUser.rank}
                    </div>
                    
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 p-0.5">
                      <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center">
                        {lUser.avatar.startsWith('http') || lUser.avatar.startsWith('/') || lUser.avatar.startsWith('data:') ? (
                          <img src={lUser.avatar} alt={lUser.userName} className="w-full h-full object-cover rounded-full" />
                        ) : (
                          <span className="text-lg">{lUser.avatar}</span>
                        )}
                      </div>
                    </div>
                    
                    {/* User info */}
                    <div>
                      <h4 className="text-white font-semibold">
                        {truncateUsername(lUser.userName)}
                        {lUser.isPremium && <span className="text-yellow-400 ml-1 text-xs">PRO</span>}
                      </h4>
                      <div className="text-sm text-gray-400">
                        Level {lUser.level}
                      </div>
                    </div>
                  </div>
                  
                  {/* Stats */}
                  <div className="text-right">
                    <div className="flex items-center space-x-1">
                      <span className="text-orange-400">🍕</span>
                      <span className="text-white font-bold text-sm">
                        {getCurrentValue(lUser).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm text-gray-400">
                      {getCurrentFilterDisplay()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

        </>
      )}

      {/* Leaderboard info */}
      <div className="bg-gradient-to-r from-cyan-500/10 to-purple-500/10 border border-cyan-500/30 p-4 rounded-2xl">
        <h3 className="text-cyan-400 font-semibold mb-2">
          <Info className="w-5 h-5 inline mr-2" />
          Leaderboard Info
        </h3>
        <div className="text-sm text-gray-400 space-y-1">
          <p>• Rankings update every hour</p>
          <p>• Badges are earned based on total achievements</p>
          <p>• Premium users get highlighted positions</p>
          <p>• Special rewards for top 10 weekly winners!</p>
        </div>
      </div>

      {/* Season rewards preview */}
      <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/30 p-4 rounded-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-yellow-400 font-bold text-sm flex items-center">
            <Trophy className="w-4 h-4 mr-1 flex-shrink-0" />
            <span className="truncate">{seasonData?.name || 'Season Rewards'}</span>
          </h3>
          <div className="text-xs bg-yellow-500/20 px-2 py-1 rounded-full border border-yellow-500/30 flex items-center ml-2">
            <Clock className="w-3 h-3 mr-1 flex-shrink-0" />
            <span className="text-yellow-300 font-medium whitespace-nowrap">{timeRemaining || 'Loading...'}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-yellow-400 text-lg font-bold">#1</div>
            <div className="text-white text-sm">15,000 🍕</div>
            <div className="text-cyan-400 text-xs">+5,000 XP</div>
          </div>
          <div>
            <div className="text-gray-300 text-lg font-bold">#2-3</div>
            <div className="text-white text-sm">7,500 🍕</div>
            <div className="text-cyan-400 text-xs">+2,500 XP</div>
          </div>
          <div>
            <div className="text-orange-400 text-lg font-bold">#4-10</div>
            <div className="text-white text-sm">3,000 🍕</div>
            <div className="text-purple-400 text-xs">Premium 7 days</div>
          </div>
        </div>
      </div>
    </div>
  );
};