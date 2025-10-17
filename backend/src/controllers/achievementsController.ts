// controllers/achievementsController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';

export async function getAllAchievements(req: AuthRequest, res: Response) {
  try {
    const achievements = await executeQuery(
      'SELECT * FROM achievements ORDER BY id'
    );
    
    res.json({
      success: true,
      data: achievements
    });
  } catch (error) {
    console.error('Error getting achievements:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getMyAchievements(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user's current stats
    const userStats = await executeQuery(
      `SELECT u.*, us.*
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.id = ?`,
      [userId]
    );
    
    const userInfo = userStats[0] || {};
    
    // Get achievements with progress
    const achievements = await executeQuery(
      `SELECT a.*, 
              CASE WHEN ua.user_id IS NOT NULL THEN 1 ELSE 0 END as unlocked,
              ua.unlocked_at
       FROM achievements a
       LEFT JOIN user_achievements ua ON a.id = ua.achievement_id AND ua.user_id = ?
       ORDER BY 
         CASE a.tier 
           WHEN 'bronze' THEN 1 
           WHEN 'silver' THEN 2 
           WHEN 'gold' THEN 3 
           WHEN 'platinum' THEN 4 
         END,
         a.id`,
      [userId]
    );
    
    // Calculate progress for each achievement
    const achievementsWithProgress = achievements.map((achievement: any) => {
      let progress = 0;
      let current = 0;
      
      switch (achievement.requirement_type) {
        case 'tasks_completed':
          current = userInfo.tasks_completed || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'games_won':
          current = userInfo.games_won || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'farming_hours':
          current = userInfo.farming_hours || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'tokens_staked':
          current = userInfo.total_staked || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'level':
          current = userInfo.level || 1;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'tokens':
          current = userInfo.tokens || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
        case 'is_premium':
          current = userInfo.is_premium ? 1 : 0;
          progress = current ? 100 : 0;
          break;
        case 'referrals':
          current = userInfo.total_referrals || 0;
          progress = Math.min((current / achievement.requirement_value) * 100, 100);
          break;
      }
      
      return {
        id: achievement.id,
        name: achievement.name,
        description: achievement.description,
        icon: getAchievementIcon(achievement.name),
        progress: achievement.unlocked ? 100 : Math.floor(progress),
        total: achievement.requirement_value,
        current: achievement.unlocked ? achievement.requirement_value : current,
        unlocked: Boolean(achievement.unlocked),
        reward: achievement.reward_tokens,
        tier: achievement.tier,
        unlocked_at: achievement.unlocked_at
      };
    });
    
    res.json({
      success: true,
      data: achievementsWithProgress
    });
  } catch (error) {
    console.error('Error getting user achievements:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

function getAchievementIcon(name: string): string {
  const iconMap: Record<string, string> = {
    'First Steps': '👶',
    'Social Butterfly': '🦋',
    'Early Bird': '🐦',
    'Novice Farmer': '🌱',
    'First Referral': '👥',
    'Task Master': '✅',
    'Game Enthusiast': '🎮',
    'Staking Beginner': '💰',
    'Social Network': '🌐',
    'Level 10': '⭐',
    'Game Master': '🏆',
    'Farming Expert': '🌾',
    'Staking Pro': '💎',
    'Community Leader': '👑',
    'Level 25': '✨',
    'Token Millionaire': '🤑',
    'Level Legend': '🏅',
    'Ultimate Gamer': '🎯',
    'Farming Tycoon': '🚜',
    'Premium Elite': '👑',
    'Early Investor': '📈',
    'Presale Whale': '🐋',
    'Diamond Hands': '💎'
  };
  
  return iconMap[name] || '🏆';
}

export async function checkAchievements(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    
    await connection.beginTransaction();
    
    // Get user stats and info
    const users = await connection.execute(
      `SELECT u.*, us.*
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.id = ?`,
      [userId]
    );
    
    if (((users as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    const user = (users as any)[0][0];
    const newAchievements = [];
    
    // Check First Steps (complete first task)
    if (user.tasks_completed >= 1) {
      const result = await checkAndUnlockAchievement(connection, userId, 'First Steps');
      if (result) newAchievements.push(result);
    }
    
    // Check Social Butterfly (complete all social tasks)
    const socialTasks = await connection.execute(
      `SELECT COUNT(*) as count FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? AND ut.completed = 1 AND t.category = 'social'`,
      [userId]
    );
    
    if ((socialTasks as any)[0][0].count >= 3) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Social Butterfly');
      if (result) newAchievements.push(result);
    }
    
    // Check Game Master (win 50 games)
    if (user.games_won >= 50) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Game Master');
      if (result) newAchievements.push(result);
    }
    
    // Check Farming Expert (farm 100 hours)
    if (user.farming_hours >= 100) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Farming Expert');
      if (result) newAchievements.push(result);
    }
    
    // Check Staking Pro (stake 100k tokens)
    if (user.total_staked >= 100000) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Staking Pro');
      if (result) newAchievements.push(result);
    }
    
    // Check Community Leader (25 referrals)
    const referrals = await connection.execute(
      'SELECT COUNT(*) as count FROM friends WHERE user_id = ?',
      [userId]
    );
    
    if (referrals[0][0].count >= 25) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Community Leader');
      if (result) newAchievements.push(result);
    }
    
    // Check Token Millionaire (1M tokens)
    if (user.tokens >= 1000000) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Token Millionaire');
      if (result) newAchievements.push(result);
    }
    
    // Check Level Legend (level 50)
    if (user.level >= 50) {
      const result = await checkAndUnlockAchievement(connection, userId, 'Level Legend');
      if (result) newAchievements.push(result);
    }
    
    // Update achievement count in user stats
    await connection.execute(
      `UPDATE user_stats 
       SET achievements_unlocked = (
         SELECT COUNT(*) FROM user_achievements WHERE user_id = ?
       )
       WHERE user_id = ?`,
      [userId, userId]
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        new_achievements: newAchievements,
        total_achievements: user.achievements_unlocked + newAchievements.length
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error checking achievements:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

async function checkAndUnlockAchievement(connection: any, userId: number, achievementName: string) {
  try {
    // Get achievement details
    const achievements = await connection.execute(
      'SELECT * FROM achievements WHERE name = ?',
      [achievementName]
    );
    
    if (((achievements as any)[0]).length === 0) {
      return null;
    }
    
    const achievement = (achievements as any)[0][0];
    
    // Check if already unlocked
    const existing = await connection.execute(
      'SELECT * FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
      [userId, achievement.id]
    );
    
    if (((existing as any)[0]).length > 0) {
      return null; // Already unlocked
    }
    
    // Unlock achievement
    await connection.execute(
      'INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
      [userId, achievement.id]
    );
    
    // Create notification
    await createNotification(
      userId,
      `Achievement unlocked: ${achievement.name}! ${achievement.icon}`,
      'success'
    );
    
    return achievement;
  } catch (error) {
    console.error('Error unlocking achievement:', error);
    return null;
  }
}

export async function getAchievementProgress(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const progress = await executeQuery(
      `SELECT 
        (SELECT COUNT(*) FROM user_achievements WHERE user_id = ?) as unlocked_count,
        (SELECT COUNT(*) FROM achievements) as total_count,
        (SELECT COUNT(*) FROM user_achievements ua
         JOIN achievements a ON ua.achievement_id = a.id
         WHERE ua.user_id = ? AND a.requirement_type = 'tasks_completed') as task_achievements,
        (SELECT COUNT(*) FROM user_achievements ua
         JOIN achievements a ON ua.achievement_id = a.id
         WHERE ua.user_id = ? AND a.requirement_type = 'games_won') as game_achievements,
        (SELECT COUNT(*) FROM user_achievements ua
         JOIN achievements a ON ua.achievement_id = a.id
         WHERE ua.user_id = ? AND a.requirement_type = 'farming_hours') as farming_achievements`,
      [userId, userId, userId, userId]
    );
    
    const data = (progress as any)[0];
    const percentage = Math.round((data.unlocked_count / data.total_count) * 100);
    
    res.json({
      success: true,
      data: {
        unlocked: data.unlocked_count,
        total: data.total_count,
        percentage,
        categories: {
          tasks: data.task_achievements,
          games: data.game_achievements,
          farming: data.farming_achievements
        }
      }
    });
  } catch (error) {
    console.error('Error getting achievement progress:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getTopAchievers(req: AuthRequest, res: Response) {
  try {
    const { limit = 10 } = req.query;
    
    const topAchievers = await executeQuery(
      `SELECT u.id, u.username, u.avatar, u.level,
              COUNT(ua.achievement_id) as achievement_count,
              GROUP_CONCAT(a.icon SEPARATOR '') as achievement_icons
       FROM users u
       JOIN user_achievements ua ON u.id = ua.user_id
       JOIN achievements a ON ua.achievement_id = a.id
       GROUP BY u.id
       ORDER BY achievement_count DESC
       LIMIT ?`,
      [limit]
    );
    
    res.json({
      success: true,
      data: topAchievers
    });
  } catch (error) {
    console.error('Error getting top achievers:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}