// controllers/leaderboardController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { sendNotificationToUser, broadcastLeaderboardUpdate } from '../services/socketService';

export async function getLeaderboard(req: any, res: Response) {
  try {
    const { filter = 'tokens', period = 'all-time', limit = 100 } = req.query;
    const limitValue = parseInt(limit as string, 10) || 100;
    
    // Check if user_stats table exists
    const tableCheck = await executeQuery(
      'SHOW TABLES LIKE "user_stats"',
      []
    );
    
    const hasUserStats = tableCheck.length > 0;
    
    let query: string;
    
    if (hasUserStats) {
      // Build query with user_stats
      query = `
        SELECT u.id, u.telegram_id, u.username, u.avatar, u.tokens, u.level, u.experience,
               COALESCE(us.daily_tokens_earned, 0) as dailyEarnings,
               COALESCE(us.total_earned, 0) as totalEarnings,
               CASE 
                 WHEN u.tokens >= 900000 THEN 'legendary'
                 WHEN u.tokens >= 700000 THEN 'epic'
                 WHEN u.tokens >= 500000 THEN 'rare'
                 WHEN u.tokens >= 300000 THEN 'uncommon'
                 ELSE 'common'
               END as badge,
               u.is_premium as isPremium
        FROM users u
        LEFT JOIN user_stats us ON u.id = us.user_id
        WHERE u.username IS NOT NULL AND u.username != ''`;
      
      // Add time filter based on period
      switch(period) {
        case 'weekly':
          query += ' AND (us.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) OR us.updated_at IS NULL)';
          break;
        case 'monthly':
          query += ' AND (us.updated_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) OR us.updated_at IS NULL)';
          break;
      }
      
      // Sort properly based on filter
      if (filter === 'level') {
        query += ' ORDER BY u.level DESC, u.experience DESC';
      } else if (filter === 'daily') {
        query += ' ORDER BY COALESCE(us.daily_tokens_earned, 0) DESC';
      } else {
        query += ' ORDER BY u.tokens DESC';
      }
    } else {
      // Fallback query without user_stats
      query = `
        SELECT u.id, u.telegram_id, u.username, u.avatar, u.tokens, u.level, u.experience,
               0 as dailyEarnings,
               0 as totalEarnings,
               CASE 
                 WHEN u.tokens >= 900000 THEN 'legendary'
                 WHEN u.tokens >= 700000 THEN 'epic'
                 WHEN u.tokens >= 500000 THEN 'rare'
                 WHEN u.tokens >= 300000 THEN 'uncommon'
                 ELSE 'common'
               END as badge,
               u.is_premium as isPremium
        FROM users u
        WHERE u.username IS NOT NULL AND u.username != ''`;
      
      // Sort based on filter (no daily option without user_stats)
      if (filter === 'level') {
        query += ' ORDER BY u.level DESC, u.experience DESC';
      } else {
        query += ' ORDER BY u.tokens DESC';
      }
    }
    
    // Add limit
    query += ' LIMIT ?';
    
    const leaderboard = await executeQuery(query, [limitValue]);
    
    // Add rankings and format response
    const rankedLeaderboard = (leaderboard as any).map((user: any, index: number) => ({
      id: user.id,
      rank: index + 1,
      username: user.username || `User_${user.id}`,
      avatar: user.avatar || '🧑‍🦲',
      tokens: parseInt(user.tokens) || 0,
      level: parseInt(user.level) || 1,
      experience: parseInt(user.experience) || 0,
      dailyEarnings: parseInt(user.dailyEarnings) || 0,
      totalEarnings: parseInt(user.totalEarnings) || 0,
      badge: user.badge || 'common',
      isPremium: user.isPremium === 1,
      // Additional fields for frontend compatibility
      userName: user.username || `User_${user.id}`,
      weeklyEarnings: parseInt(user.dailyEarnings) || 0,
      monthlyEarnings: parseInt(user.totalEarnings) || 0
    }));
    
    res.json({ success: true, data: rankedLeaderboard });
  } catch (error) {
    console.error('Error getting leaderboard:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch leaderboard data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

export async function getWeeklyLeaderboard(req: AuthRequest, res: Response) {
  try {
    const { limit = 100 } = req.query;
    
    const leaderboard = await executeQuery(
      `SELECT u.id, u.telegram_id, u.username, u.avatar, u.tokens, u.level, u.experience,
              COALESCE(us.daily_tokens_earned, 0) as dailyEarnings,
              COALESCE(us.total_earned, 0) as totalEarnings,
              CASE 
                WHEN u.tokens >= 900000 THEN 'legendary'
                WHEN u.tokens >= 700000 THEN 'epic'
                WHEN u.tokens >= 500000 THEN 'rare'
                WHEN u.tokens >= 300000 THEN 'uncommon'
                ELSE 'common'
              END as badge,
              u.is_premium as isPremium
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.username IS NOT NULL AND u.username != '' AND us.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       ORDER BY us.daily_tokens_earned DESC
       LIMIT ?`,
      [parseInt(limit as string) || 100]
    );
    
    // Add rankings and format response
    const rankedLeaderboard = (leaderboard as any).map((user: any, index: number) => ({
      id: user.id,
      rank: index + 1,
      username: user.username,
      avatar: user.avatar || '🧑‍🦲',
      tokens: user.tokens || 0,
      level: user.level || 1,
      experience: user.experience || 0,
      dailyEarnings: user.dailyEarnings || 0,
      totalEarnings: user.totalEarnings || 0,
      badge: user.badge,
      isPremium: user.isPremium === 1,
      // Additional fields for frontend compatibility
      userName: user.username,
      weeklyEarnings: user.dailyEarnings || 0,
      monthlyEarnings: user.totalEarnings || 0
    }));
    
    res.json({ success: true, data: rankedLeaderboard });
  } catch (error) {
    console.error('Error getting weekly leaderboard:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateLeaderboardCache() {
  const connection = await getConnection();
  
  try {
    await connection.beginTransaction();
    
    // Clear existing cache
    await connection.execute('DELETE FROM leaderboard_cache');
    
    // Get all users sorted by tokens
    const users = await connection.execute(
      `SELECT u.id, u.tokens, u.level,
              COALESCE(us.daily_tokens_earned, 0) as daily_earnings,
              CASE 
                WHEN u.tokens >= 900000 THEN 'legendary'
                WHEN u.tokens >= 700000 THEN 'epic'
                WHEN u.tokens >= 500000 THEN 'rare'
                WHEN u.tokens >= 300000 THEN 'uncommon'
                ELSE 'common'
              END as badge
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       ORDER BY u.tokens DESC`
    );
    
    // Insert with calculated ranks
    const userRows = (users[0] as any[]);
    if (userRows.length > 0) {
      const values = userRows.map((user, index) => [
        user.id,
        index + 1, // rank
        user.tokens,
        user.level,
        user.daily_earnings,
        user.badge
      ]);
      
      await connection.query(
        `INSERT INTO leaderboard_cache (user_id, rank, tokens, level, daily_earnings, badge) VALUES ?`,
        [values]
      );
    }
    
    await connection.commit();
    
    // Broadcast update to all connected users
    await broadcastLeaderboardUpdate({});
    
    console.log('Leaderboard cache updated successfully');
  } catch (error) {
    await connection.rollback();
    console.error('Error updating leaderboard cache:', error);
  } finally {
    connection.release();
  }
}

export async function getSeasonRewards(req: AuthRequest, res: Response) {
  try {
    const seasonRewards = [
      { rank: 1, tokens: 10000, nft: true, description: '1st Place + Exclusive NFT' },
      { rank: 2, tokens: 7500, nft: false, description: '2nd Place' },
      { rank: 3, tokens: 5000, nft: false, description: '3rd Place' },
      { rank: 10, tokens: 1000, nft: false, description: '4th-10th Place' },
      { rank: 25, tokens: 500, nft: false, description: '11th-25th Place' },
      { rank: 50, tokens: 250, nft: false, description: '26th-50th Place' },
      { rank: 100, tokens: 100, nft: false, description: '51st-100th Place' },
    ];
    
    // Calculate season end date (last day of current month)
    const now = new Date();
    const seasonEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const daysRemaining = Math.ceil((seasonEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    res.json({
      success: true,
      data: {
        rewards: seasonRewards,
        season_end: seasonEnd,
        days_remaining: daysRemaining
      }
    });
  } catch (error) {
    console.error('Error getting season rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getUserRank(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const userRank = await executeQuery(
      `SELECT COUNT(*) + 1 as rank
       FROM users
       WHERE tokens > (SELECT tokens FROM users WHERE id = ?)`,
      [userId]
    );
    
    const userStats = await executeQuery(
      `SELECT u.tokens, u.level, us.daily_tokens_earned
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.id = ?`,
      [userId]
    );
    
    res.json({
      success: true,
      data: {
        rank: userRank[0].rank,
        tokens: userStats[0].tokens,
        level: userStats[0].level,
        daily_earnings: userStats[0].daily_tokens_earned || 0
      }
    });
  } catch (error) {
    console.error('Error getting user rank:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}