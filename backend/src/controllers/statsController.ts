// controllers/statsController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery } from '../config/database';

export async function getDailyStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const today = new Date().toISOString().split('T')[0];
    
    // Get today's stats for the user
    const [userStatsRow] = await executeQuery(
      `SELECT * FROM user_stats WHERE user_id = ?`,
      [userId]
    );
    
    // If no stats exist, create them
    if (!userStatsRow) {
      await executeQuery(
        `INSERT INTO user_stats (user_id) VALUES (?)`,
        [userId]
      );
    }
    
    // Get today's breakdown of tokens earned
    const [taskStats] = await executeQuery(
      `SELECT COUNT(*) as tasks_completed, COALESCE(SUM(t.reward), 0) as tokens_earned
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? 
       AND DATE(ut.completed_at) = ?
       AND ut.completed = 1`,
      [userId, today]
    );
    
    const [farmingStats] = await executeQuery(
      `SELECT COALESCE(SUM(tokens_earned), 0) as farming_tokens
       FROM farming_sessions
       WHERE user_id = ?
       AND DATE(end_time) = ?
       AND is_active = 0
       AND claimed = 1`,
      [userId, today]
    );
    
    const [gameStats] = await executeQuery(
      `SELECT COALESCE(SUM(tokens_earned), 0) as game_tokens
       FROM game_sessions
       WHERE user_id = ?
       AND DATE(completed_at) = ?`,
      [userId, today]
    );
    
    const taskTokens = Number(taskStats?.tokens_earned) || 0;
    const farmingTokens = Number(farmingStats?.farming_tokens) || 0;
    const gameTokens = Number(gameStats?.game_tokens) || 0;
    const totalTokens = taskTokens + farmingTokens + gameTokens;
    const xpEarned = Math.floor(totalTokens * 0.1);
    
    // Calculate percentage changes (mock for now, can be calculated from historical data)
    const percentageChanges = {
      tokens: Math.floor(Math.random() * 20) + 1,
      tasks: Math.floor(Math.random() * 5) + 1,
      xp: Math.floor(Math.random() * 15) + 1
    };
    
    res.json({
      success: true,
      data: {
        tokensEarned: totalTokens,
        tasksCompleted: taskStats?.tasks_completed || 0,
        xpEarned: xpEarned,
        farmingTokens: farmingTokens,
        taskTokens: taskTokens,
        gameTokens: gameTokens,
        percentageChanges: percentageChanges
      }
    });
  } catch (error) {
    console.error('Error getting daily stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getTotalStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user basic data
    const [userData] = await executeQuery(
      `SELECT tokens, level, experience FROM users WHERE id = ?`,
      [userId]
    );

    // Get achievements count - ensure we get correct count
    const [achievementsData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) as achievements_unlocked 
       FROM user_achievements 
       WHERE user_id = ?`,
      [userId]
    );

    // Get tasks completed count - using COALESCE to handle null results
    const [tasksData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) as tasks_completed
       FROM user_tasks 
       WHERE user_id = ? AND completed = 1`,
      [userId]
    );

    // Get seasons played count (counting user participation in season rewards)
    const [seasonsData] = await executeQuery(
      `SELECT COALESCE(COUNT(DISTINCT season_id), 0) as seasons_played
       FROM season_rewards 
       WHERE user_id = ?`,
      [userId]
    );
    
    // If no seasons played yet, check if user has played games (for backward compatibility)
    let seasonsPlayed = seasonsData?.seasons_played || 0;
    
    // If no season data, try to get from game sessions as fallback
    if (seasonsPlayed === 0) {
      const [gameSessionsData] = await executeQuery(
        `SELECT COALESCE(COUNT(*), 0) as game_sessions_count
         FROM game_sessions 
         WHERE user_id = ? AND completed_at IS NOT NULL`,
        [userId]
      );
      seasonsPlayed = Math.min(gameSessionsData?.game_sessions_count || 0, 10); // Cap at reasonable number
    }
    
    const gamesWon = seasonsPlayed; // Using seasons played as "games won" stat

    // Get friends referred count (users referred by this user's referral code)
    // First get user's referral code
    const [userReferralData] = await executeQuery(
      `SELECT referral_code FROM users WHERE id = ?`,
      [userId]
    );
    
    let friendsReferred = 0;
    if (userReferralData?.referral_code) {
      const [friendsData] = await executeQuery(
        `SELECT COUNT(*) as friends_referred
         FROM users 
         WHERE referred_by = ?`,
        [userReferralData.referral_code]
      );
      friendsReferred = friendsData?.friends_referred || 0;
    }

    // Get total earned (from user_activity table)
    const [totalEarnedData] = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_earned
       FROM user_activity 
       WHERE user_id = ? AND amount > 0 AND is_xp = 0`,
      [userId]
    );

    // Get total staked
    const [totalStakedData] = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_staked
       FROM stakes 
       WHERE user_id = ?`,
      [userId]
    );

    // Get farming hours (approximate from farming sessions)
    const [farmingData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) * 8 as farming_hours
       FROM farming_sessions 
       WHERE user_id = ? AND is_active = 0`,
      [userId]
    );

    const stats = [{
      tokens: userData?.tokens || 0,
      level: userData?.level || 1,
      experience: userData?.experience || 0,
      total_earned: totalEarnedData?.total_earned || 0,
      total_staked: totalStakedData?.total_staked || 0,
      tasks_completed: tasksData?.tasks_completed || 0,
      games_won: gamesWon,
      achievements_unlocked: achievementsData?.achievements_unlocked || 0,
      farming_hours: farmingData?.farming_hours || 0,
      friends_referred: friendsReferred
    }];
    
    const userStats = stats[0] || {
      tokens: 0,
      level: 1,
      experience: 0,
      total_earned: 0,
      total_staked: 0,
      tasks_completed: 0,
      games_won: gamesWon,
      achievements_unlocked: 0,
      farming_hours: 0,
      friends_referred: friendsReferred
    };
    
    res.json({
      success: true,
      data: userStats
    });
  } catch (error) {
    console.error('Error getting total stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getTodayPerformance(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const today = new Date().toISOString().split('T')[0];
    
    // Get today's performance from user_tasks completed today
    const performance = await executeQuery(
      `SELECT 
        COUNT(*) as tasks_completed,
        COALESCE(SUM(t.reward), 0) as tokens_earned,
        COALESCE(SUM(FLOOR(t.reward / 10)), 0) as xp_earned
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? 
       AND DATE(ut.completed_at) = ?
       AND ut.completed = 1`,
      [userId, today]
    );
    
    // Get farming tokens claimed today
    const [farmingClaimed] = await executeQuery(
      `SELECT COALESCE(SUM(tokens_earned), 0) as farming_tokens
       FROM farming_sessions
       WHERE user_id = ?
       AND DATE(end_time) = ?
       AND is_active = 0
       AND claimed = 1`,
      [userId, today]
    );
    
    const farmingTokens = farmingClaimed?.farming_tokens || 0;
    const totalTokensEarned = performance[0].tokens_earned + farmingTokens;
    const totalXp = performance[0].xp_earned + Math.floor(farmingTokens / 10);
    
    res.json({
      date: today,
      tasks_completed: performance[0].tasks_completed,
      tokens_earned: totalTokensEarned,
      xp_earned: totalXp,
      farming_tokens: farmingTokens,
      task_tokens: performance[0].tokens_earned
    });
  } catch (error) {
    console.error('Error getting today performance:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getTaskProgress(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const taskId = parseInt(req.params.taskId);
    
    if (!taskId) {
      return res.status(400).json({ success: false, message: 'Invalid task ID' });
    }
    
    // Check if task is already completed
    const userTask = await executeQuery(
      'SELECT completed FROM user_tasks WHERE user_id = ? AND task_id = ?',
      [userId, taskId]
    );
    
    if (userTask.length > 0 && userTask[0].completed) {
      return res.json({
        taskId,
        progress: 100,
        canComplete: false,
        message: 'Task already completed'
      });
    }
    
    // Import the verification function to get progress
    const { verifyTaskRequirements } = require('../services/taskVerificationService');
    const verification = await verifyTaskRequirements(userId, taskId);
    
    console.log('Task progress check:', { userId, taskId, verification });
    
    res.json({
      taskId,
      progress: verification.progress,
      canComplete: verification.canComplete,
      message: verification.message
    });
    
  } catch (error) {
    console.error('Error getting task progress:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getWeeklyEarnings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const today = new Date();
    const weeklyData = [];
    
    // Get data for the last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      // Get task earnings for the day
      const [taskStats] = await executeQuery(
        `SELECT COALESCE(SUM(t.reward), 0) as task_tokens
         FROM user_tasks ut
         JOIN tasks t ON ut.task_id = t.id
         WHERE ut.user_id = ? 
         AND DATE(ut.completed_at) = ?
         AND ut.completed = 1`,
        [userId, dateStr]
      );
      
      // Get farming earnings for the day
      const [farmingStats] = await executeQuery(
        `SELECT COALESCE(SUM(tokens_earned), 0) as farming_tokens
         FROM farming_sessions
         WHERE user_id = ?
         AND DATE(end_time) = ?
         AND is_active = 0
         AND claimed = 1`,
        [userId, dateStr]
      );
      
      // Get game earnings for the day
      const [gameStats] = await executeQuery(
        `SELECT COALESCE(SUM(tokens_earned), 0) as game_tokens
         FROM game_sessions
         WHERE user_id = ?
         AND DATE(completed_at) = ?`,
        [userId, dateStr]
      );
      
      const taskTokens = Number(taskStats?.task_tokens) || 0;
      const farmingTokens = Number(farmingStats?.farming_tokens) || 0;
      const gameTokens = Number(gameStats?.game_tokens) || 0;
      
      weeklyData.push({
        date: dateStr,
        tokens: taskTokens + farmingTokens + gameTokens,
        tasks: taskTokens,
        farming: farmingTokens,
        games: gameTokens
      });
    }
    
    res.json({
      success: true,
      data: weeklyData
    });
  } catch (error) {
    console.error('Error getting weekly earnings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getGlobalStats(req: AuthRequest, res: Response) {
  try {
    // Get total token circulation (excluding test users and system users)
    const [circulationData] = await executeQuery(
      `SELECT 
        SUM(tokens) as total_in_circulation,
        (SELECT MAX(tokens) FROM users WHERE id NOT IN (999, 43371) AND username != 'test_user' AND username != 'system') as max_tokens_per_user
       FROM users 
       WHERE id NOT IN (999, 43371) AND username != 'test_user' AND username != 'system'`
    );
    
    // Get online users (last 2 hours) - using updated_at as activity indicator
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const [onlineData] = await executeQuery(
      `SELECT COUNT(*) as online_users
       FROM users
       WHERE updated_at >= ?`,
      [twoHoursAgo]
    );
    
    // Get total games played
    const [gamesData] = await executeQuery(
      `SELECT COUNT(*) as total_games_played
       FROM game_sessions
       WHERE completed_at IS NOT NULL`
    );
    
    // Get total current stakes (all active stakes)
    const [stakingData] = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_currently_staked
       FROM stakes`
    );
    
    const totalSupply = 360000000000; // 360 billion PZPNY total supply
    const circulation = circulationData?.total_in_circulation || 0;
    
    res.json({
      success: true,
      data: {
        tokenCirculation: {
          inCirculation: circulation,
          totalSupply: totalSupply,
          percentage: Math.round((circulation / totalSupply) * 100 * 100) / 100
        },
        onlineUsers: onlineData?.online_users || 0,
        totalGamesPlayed: gamesData?.total_games_played || 0,
        totalCurrentlyStaked: stakingData?.total_currently_staked || 0
      }
    });
  } catch (error) {
    console.error('Error getting global stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}