// services/farmingService.ts
import { getPool } from '../db';
import { redis } from './redisService';
import { achievementService } from './achievementService';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

interface FarmingSession {
  user_id: number;
  last_claim_time: Date;
  total_farmed: number;
  consecutive_days: number;
  last_action_time: Date;
}

const BASE_FARMING_RATE = 0.001; // Per second
const PREMIUM_MULTIPLIER = 1.5;
const CONSECUTIVE_DAY_BONUS = 0.1; // 10% per day, max 100%

export const farmingService = {
  async startFarming(userId: number): Promise<void> {
    const query = `
      UPDATE farming_sessions 
      SET last_action_time = NOW() 
      WHERE user_id = ?
    `;
    const pool = await getPool();
    await pool.execute(query, [userId]);
    await redis.del(`farming_session_${userId}`);
  },

  async calculateEarnings(userId: number): Promise<number> {
    // Check cache first
    const cached = await redis.get(`earnings_${userId}`);
    if (cached) return parseFloat(cached);

    const query = `
      SELECT fs.*, u.is_premium
      FROM farming_sessions fs
      JOIN users u ON fs.user_id = u.id
      WHERE fs.user_id = ?
    `;
    
    const pool = await getPool();
    const [rows] = await pool.execute(query, [userId]);
    if (!rows.length) return 0;

    const session = (rows as any)[0];
    const now = new Date();
    const lastClaim = new Date(session.last_claim_time);
    const timeDiffSeconds = (now.getTime() - lastClaim.getTime()) / 1000;

    let rate = BASE_FARMING_RATE;
    if (session.is_premium) {
      rate *= PREMIUM_MULTIPLIER;
    }

    // Apply consecutive day bonus
    const dayBonus = Math.min(session.consecutive_days * CONSECUTIVE_DAY_BONUS, 1);
    rate *= (1 + dayBonus);

    const earnings = timeDiffSeconds * rate;
    
    // Cache for 5 seconds
    await redis.setex(`earnings_${userId}`, 5, earnings.toString());
    
    return earnings;
  },

  async claimEarnings(userId: number): Promise<number> {
    const earnings = await this.calculateEarnings(userId);
    
    if (earnings > 0) {
      const pool = await getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        // Update farming session
        const updateQuery = `
          UPDATE farming_sessions 
          SET total_farmed = total_farmed + ?,
              last_claim_time = NOW(),
              last_action_time = NOW()
          WHERE user_id = ?
        `;
        await conn.execute(updateQuery, [earnings, userId]);

        // Update user balance
        const balanceQuery = `
          UPDATE users 
          SET balance = balance + ?,
              total_earned = total_earned + ?
          WHERE id = ?
        `;
        await conn.execute(balanceQuery, [earnings, earnings, userId]);

        // Check consecutive days
        const [sessionRows] = await conn.execute(
          'SELECT * FROM farming_sessions WHERE user_id = ?',
          [userId]
        );

        if (sessionRows.length > 0) {
          const session = (sessionRows as any)[0];
          const lastClaim = new Date(session.last_claim_time);
          const now = new Date();
          const daysDiff = Math.floor((now.getTime() - lastClaim.getTime()) / (1000 * 60 * 60 * 24));

          if (daysDiff === 1) {
            // Consecutive day
            await conn.execute(
              'UPDATE farming_sessions SET consecutive_days = consecutive_days + 1 WHERE user_id = ?',
              [userId]
            );
          } else if (daysDiff > 1) {
            // Reset streak
            await conn.execute(
              'UPDATE farming_sessions SET consecutive_days = 1 WHERE user_id = ?',
              [userId]
            );
          }
        }

        await conn.commit();

        // Check achievements
        await achievementService.checkAchievements(userId, 'farming');

        // Clear cache
        await redis.del(`earnings_${userId}`);
        await redis.del(`user_stats_${userId}`);

        return earnings;
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    }

    return 0;
  },

  async getStats(userId: number): Promise<any> {
    const cacheKey = `farming_stats_${userId}`;
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const query = `
      SELECT 
        fs.*,
        u.is_premium,
        (SELECT COUNT(*) FROM users) as total_farmers,
        (SELECT RANK() OVER (ORDER BY total_farmed DESC) FROM farming_sessions WHERE user_id = ?) as rank
      FROM farming_sessions fs
      JOIN users u ON fs.user_id = u.id
      WHERE fs.user_id = ?
    `;

    const pool = await getPool();
    const [rows] = await pool.execute(query, [userId, userId]) as [any[], any];
    if (!rows.length) return null;

    const stats = {
      ...rows[0],
      current_earnings: await this.calculateEarnings(userId),
      farming_rate: this.calculateRate(rows[0])
    };

    await redis.setex(cacheKey, 60, JSON.stringify(stats));
    return stats;
  },

  calculateRate(session: any): number {
    let rate = BASE_FARMING_RATE;
    if (session.is_premium) {
      rate *= PREMIUM_MULTIPLIER;
    }
    const dayBonus = Math.min(session.consecutive_days * CONSECUTIVE_DAY_BONUS, 1);
    rate *= (1 + dayBonus);
    return rate;
  }
};