// services/achievementService.ts
import { getPool } from '../db';
import { redis } from './redisService';
import { notificationService } from './notificationService';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

interface Achievement {
  id: number;
  name: string;
  description: string;
  category: string;
  criteria: any;
  reward: number;
  icon?: string;
}

export const achievementService = {
  async checkAchievements(userId: number, context: string): Promise<void> {
    // Get user's current stats
    const statsQuery = `
      SELECT 
        u.balance,
        u.total_earned,
        u.is_premium,
        fs.total_farmed,
        fs.consecutive_days,
        (SELECT COUNT(*) FROM friends WHERE user_id = ?) as friends_count,
        (SELECT COUNT(*) FROM tasks_completed WHERE user_id = ?) as tasks_completed,
        (SELECT SUM(amount) FROM stakes WHERE user_id = ? AND status = 'ACTIVE') as total_staked,
        (SELECT MAX(score) FROM game_scores WHERE user_id = ?) as max_game_score
      FROM users u
      LEFT JOIN farming_sessions fs ON u.id = fs.user_id
      WHERE u.id = ?
    `;

    const pool = await getPool();
    const [statsRows] = await pool.execute(
      statsQuery,
      [userId, userId, userId, userId, userId]
    );

    if (!statsRows.length) return;
    const userStats = (statsRows as any)[0];

    // Get uncompleted achievements
    const achievementsQuery = `
      SELECT a.*
      FROM achievements a
      WHERE a.id NOT IN (
        SELECT achievement_id 
        FROM user_achievements 
        WHERE user_id = ?
      )
      AND (a.category = ? OR ? = 'all')
    `;

    const [achievements] = await pool.execute(
      achievementsQuery,
      [userId, context, context]
    );

    const unlockedAchievements: Achievement[] = [];

    for (const achievement of achievements) {
      const criteria = JSON.parse(achievement.criteria);
      let unlocked = false;

      switch (achievement.category) {
        case 'farming':
          if (criteria.total_farmed && userStats.total_farmed >= criteria.total_farmed) {
            unlocked = true;
          }
          if (criteria.consecutive_days && userStats.consecutive_days >= criteria.consecutive_days) {
            unlocked = true;
          }
          break;

        case 'social':
          if (criteria.friends_count && userStats.friends_count >= criteria.friends_count) {
            unlocked = true;
          }
          break;

        case 'tasks':
          if (criteria.tasks_completed && userStats.tasks_completed >= criteria.tasks_completed) {
            unlocked = true;
          }
          break;

        case 'staking':
          if (criteria.total_staked && userStats.total_staked >= criteria.total_staked) {
            unlocked = true;
          }
          break;

        case 'gaming':
          if (criteria.max_score && userStats.max_game_score >= criteria.max_score) {
            unlocked = true;
          }
          break;

        case 'wealth':
          if (criteria.balance && userStats.balance >= criteria.balance) {
            unlocked = true;
          }
          if (criteria.total_earned && userStats.total_earned >= criteria.total_earned) {
            unlocked = true;
          }
          break;

        case 'premium':
          if (criteria.is_premium && userStats.is_premium) {
            unlocked = true;
          }
          break;
      }

      if (unlocked) {
        unlockedAchievements.push(achievement);
      }
    }

    // Grant achievements
    if (unlockedAchievements.length > 0) {
      const pool = await getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        for (const achievement of unlockedAchievements) {
          // Add achievement to user
          await conn.execute(
            'INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
            [userId, achievement.id]
          );

          // Grant reward
          await conn.execute(
            'UPDATE users SET balance = balance + ? WHERE id = ?',
            [achievement.reward, userId]
          );

          // Send notification
          await notificationService.create(
            userId,
            `Achievement Unlocked: ${achievement.name} - ${achievement.description}. Reward: ${achievement.reward} LAKY!`,
            'success'
          );
        }

        await conn.commit();

        // Clear cache
        await redis.del(`user_achievements_${userId}`);
        await redis.del(`user_stats_${userId}`);

      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    }
  },

  async getUserAchievements(userId: number): Promise<any[]> {
    const cacheKey = `user_achievements_${userId}`;
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const query = `
      SELECT 
        a.*,
        ua.unlocked_at,
        CASE WHEN ua.id IS NOT NULL THEN true ELSE false END as unlocked
      FROM achievements a
      LEFT JOIN user_achievements ua ON a.id = ua.achievement_id AND ua.user_id = ?
      ORDER BY a.category, a.display_order
    `;

    const pool = await getPool();
    const [rows] = await pool.execute(query, [userId]) as [any[], any];

    const achievements = rows.map(row => ({
      ...row,
      criteria: JSON.parse(row.criteria),
      unlocked: row.unlocked === 1
    }));

    await redis.setex(cacheKey, 300, JSON.stringify(achievements));
    return achievements;
  },

  async getProgress(userId: number): Promise<any> {
    const achievements = await this.getUserAchievements(userId);
    const totalAchievements = achievements.length;
    const unlockedAchievements = achievements.filter(a => a.unlocked).length;
    
    const byCategory: any = {};
    
    for (const achievement of achievements) {
      if (!byCategory[achievement.category]) {
        byCategory[achievement.category] = {
          total: 0,
          unlocked: 0,
          achievements: []
        };
      }
      
      byCategory[achievement.category].total++;
      if (achievement.unlocked) {
        byCategory[achievement.category].unlocked++;
      }
      byCategory[achievement.category].achievements.push(achievement);
    }

    return {
      total: totalAchievements,
      unlocked: unlockedAchievements,
      percentage: Math.round((unlockedAchievements / totalAchievements) * 100),
      categories: byCategory
    };
  }
};