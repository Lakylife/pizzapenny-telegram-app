import { executeQuery, getConnection } from '../config/database';
import { RowDataPacket } from 'mysql2';

interface Season {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'completed' | 'processing';
  rewards: any;
}

interface SeasonReward {
  season_id: number;
  user_id: number;
  position: number;
  reward_type: 'tokens' | 'xp' | 'premium_days';
  reward_amount: number;
}

export class SeasonService {
  
  // Get current active season
  static async getCurrentSeason(): Promise<Season | null> {
    const connection = await getConnection();
    try {
      const [rows] = await connection.execute(
        'SELECT * FROM seasons WHERE status = "active" AND end_date > NOW() ORDER BY created_at DESC LIMIT 1'
      );
      
      return (rows as any[]).length > 0 ? (rows as any[])[0] as Season : null;
    } finally {
      connection.release();
    }
  }

  // Get top users for current season (leaderboard positions)
  static async getSeasonLeaderboard(): Promise<any[]> {
    const connection = await getConnection();
    try {
      const [rows] = await connection.execute(`
        SELECT 
          u.id,
          u.username,
          u.tokens,
          u.level,
          u.experience,
          u.is_premium,
          ROW_NUMBER() OVER (ORDER BY u.tokens DESC) as position
        FROM users u 
        WHERE u.tokens > 0 
        ORDER BY u.tokens DESC 
        LIMIT 10
      `);
      
      return rows as any[];
    } finally {
      connection.release();
    }
  }

  // Process season end and distribute rewards
  static async processSeasonEnd(seasonId: number): Promise<void> {
    const connection = await getConnection();
    
    try {
      await connection.beginTransaction();
      
      // Mark season as processing
      await connection.execute(
        'UPDATE seasons SET status = "processing" WHERE id = ?',
        [seasonId]
      );

      // Get season details
      const [seasonRows] = await connection.execute(
        'SELECT * FROM seasons WHERE id = ?',
        [seasonId]
      );
      
      if ((seasonRows as any[]).length === 0) {
        throw new Error('Season not found');
      }
      
      const season = (seasonRows as any[])[0] as Season;
      const rewards = season.rewards;
      
      // Get final leaderboard
      const leaderboard = await this.getSeasonLeaderboard();
      
      // Distribute rewards
      for (const user of leaderboard) {
        const position = user.position;
        let rewardConfig = null;
        
        if (position === 1) {
          rewardConfig = rewards['1'];
        } else if (position >= 2 && position <= 3) {
          rewardConfig = rewards['2-3'];
        } else if (position >= 4 && position <= 10) {
          rewardConfig = rewards['4-10'];
        }
        
        if (rewardConfig) {
          for (const reward of rewardConfig) {
            // Insert reward record
            await connection.execute(`
              INSERT INTO season_rewards (season_id, user_id, position, reward_type, reward_amount)
              VALUES (?, ?, ?, ?, ?)
            `, [seasonId, user.id, position, reward.type, reward.amount]);
            
            // Apply reward to user
            await this.applyRewardToUser(connection, user.id, reward.type, reward.amount);
            
            // Create notification
            await this.createSeasonRewardNotification(connection, user.id, seasonId, position, reward);
            
            // Add to recent activity
            await this.addSeasonRewardActivity(connection, user.id, seasonId, position, reward);
          }
        }
      }
      
      // Mark season as completed
      await connection.execute(
        'UPDATE seasons SET status = "completed" WHERE id = ?',
        [seasonId]
      );
      
      // Create next season
      await this.createNextSeason(connection);
      
      await connection.commit();
      console.log(`Season ${seasonId} completed and rewards distributed!`);
      
    } catch (error) {
      await connection.rollback();
      console.error('Error processing season end:', error);
      throw error;
    } finally {
      connection.release();
    }
  }

  // Apply reward to user account
  private static async applyRewardToUser(connection: any, userId: number, rewardType: string, amount: number): Promise<void> {
    switch (rewardType) {
      case 'tokens':
        await connection.execute(
          'UPDATE users SET tokens = tokens + ? WHERE id = ?',
          [amount, userId]
        );
        break;
      case 'xp':
        await connection.execute(
          'UPDATE users SET experience = experience + ? WHERE id = ?',
          [amount, userId]
        );
        break;
      case 'premium_days':
        await connection.execute(`
          UPDATE users SET 
            is_premium = 1,
            premium_expires_at = CASE 
              WHEN premium_expires_at > NOW() THEN DATE_ADD(premium_expires_at, INTERVAL ? DAY)
              ELSE DATE_ADD(NOW(), INTERVAL ? DAY)
            END
          WHERE id = ?
        `, [amount, amount, userId]);
        break;
    }
  }

  // Create notification for season reward
  private static async createSeasonRewardNotification(connection: any, userId: number, seasonId: number, position: number, reward: any): Promise<void> {
    const title = `🏆 Season Reward - Position #${position}`;
    let message = '';
    
    switch (reward.type) {
      case 'tokens':
        message = `Congratulations! You earned ${reward.amount.toLocaleString()} PZPNY tokens for finishing in position #${position}!`;
        break;
      case 'xp':
        message = `Amazing! You received ${reward.amount.toLocaleString()} XP for your outstanding performance!`;
        break;
      case 'premium_days':
        message = `Excellent! You've been granted ${reward.amount} days of Premium membership!`;
        break;
    }
    
    await connection.execute(`
      INSERT INTO notifications (user_id, title, content, type, icon, is_read, created_at)
      VALUES (?, ?, ?, 'reward', '🏆', 0, NOW())
    `, [userId, title, message]);
  }

  // Add to recent activity
  private static async addSeasonRewardActivity(connection: any, userId: number, seasonId: number, position: number, reward: any): Promise<void> {
    let activityText = '';
    
    switch (reward.type) {
      case 'tokens':
        activityText = `Received ${reward.amount.toLocaleString()} PZPNY from Season Rewards (Position #${position})`;
        break;
      case 'xp':
        activityText = `Earned ${reward.amount.toLocaleString()} XP from Season Rewards (Position #${position})`;
        break;
      case 'premium_days':
        activityText = `Unlocked ${reward.amount} days Premium from Season Rewards (Position #${position})`;
        break;
    }
    
    await connection.execute(`
      INSERT INTO activity (user_id, activity_text, created_at)
      VALUES (?, ?, NOW())
    `, [userId, activityText]);
  }

  // Create next season
  private static async createNextSeason(connection: any): Promise<void> {
    const nextSeasonNumber = await this.getNextSeasonNumber(connection);
    
    await connection.execute(`
      INSERT INTO seasons (name, start_date, end_date, rewards) VALUES (
        ?,
        NOW(),
        DATE_ADD(NOW(), INTERVAL 7 DAY),
        JSON_OBJECT(
          '1', JSON_ARRAY(
            JSON_OBJECT('type', 'tokens', 'amount', 15000),
            JSON_OBJECT('type', 'xp', 'amount', 5000)
          ),
          '2-3', JSON_ARRAY(
            JSON_OBJECT('type', 'tokens', 'amount', 7500),
            JSON_OBJECT('type', 'xp', 'amount', 2500)
          ),
          '4-10', JSON_ARRAY(
            JSON_OBJECT('type', 'tokens', 'amount', 3000),
            JSON_OBJECT('type', 'premium_days', 'amount', 7)
          )
        )
      )
    `, [`Season ${nextSeasonNumber} - New Challenge`]);
  }

  // Get next season number
  private static async getNextSeasonNumber(connection: any): Promise<number> {
    const [rows] = await connection.execute(
      'SELECT COUNT(*) as count FROM seasons'
    );
    return (rows[0] as any).count + 1;
  }

  // Check for expired seasons (should be called periodically)
  static async checkExpiredSeasons(): Promise<void> {
    const connection = await getConnection();
    try {
      const [rows] = await connection.execute(
        'SELECT id FROM seasons WHERE status = "active" AND end_date <= NOW()'
      );
      
      for (const row of rows as any[]) {
        await this.processSeasonEnd(row.id);
      }
    } finally {
      connection.release();
    }
  }
}