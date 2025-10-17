// backend/controllers/gamesController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { processReferralCommissionForUser } from '../services/processReferralCommissions';
import { broadcastDailyStatsUpdate } from '../services/socketService';
import { updateUserLevel, processLevelRewards } from '../services/levelRewardsService';
import { getLevelBonus, getBonusMultiplier } from '../config/levelBonuses';

// Level-based ticket allocation
export function getLevelBasedMaxTickets(level: number, isPremium: boolean): number {
  const baseTickets = Math.min(3 + Math.floor(level / 3), 10); // +1 ticket every 3 levels, max 10
  return isPremium ? baseTickets + 5 : baseTickets; // Premium gets +5 extra
}

export function getTicketRefreshTime(isPremium: boolean, level: number = 1): number {
  if (isPremium) {
    return 3600 * 2; // Premium: always 2 hours
  }
  
  // Regular users: Start at 24h, reduce by 1h per level, minimum 4h
  const baseHours = 24;
  const hoursReduction = level - 1; // Level 1 = 0 reduction, Level 2 = 1h reduction, etc.
  const finalHours = Math.max(4, baseHours - hoursReduction); // Minimum 4 hours
  
  return 3600 * finalHours;
}

export async function getGames(req: AuthRequest, res: Response) {
  try {
    const userId = req.user?.id;
    
    console.log(`[GAMES] Getting games for user ${userId}`);
    
    const games = await executeQuery(
      `SELECT g.*, 
              COALESCE(gp.tickets_cost, 1) as tickets_cost, 
              COALESCE(gp.token_cost, 0) as token_cost, 
              COALESCE(gp.is_premium_only, 0) as is_premium_only,
              COALESCE(u.is_premium, 0) as is_premium,
              COALESCE(u.game_tickets, 5) as game_tickets,
              COALESCE(u.level, 1) as level
       FROM games g
       LEFT JOIN game_pricing gp ON g.id = gp.game_id
       LEFT JOIN users u ON u.id = ?
       WHERE g.is_active = 1
       ORDER BY CASE WHEN g.name = 'Pizza Collector' THEN 0 ELSE 1 END, g.id`,
      [userId]
    );
    
    console.log(`[GAMES] Found ${games.length} games`);
    
    const gamesWithAvailability = games.map((game: any) => {
      const isPremium = Boolean(game.is_premium);
      const userTickets = game.game_tickets || 5;
      const ticketsCost = game.tickets_cost || 1;
      
      const hasEnoughTickets = userTickets >= ticketsCost;
      const canPlayViaPremium = isPremium && game.is_premium_only;
      const canPlayViaTickets = hasEnoughTickets && !game.is_premium_only;
      
      return {
        id: game.id,
        name: game.name,
        description: game.description,
        icon: game.icon,
        tickets_cost: ticketsCost,
        token_cost: game.token_cost || 0,
        is_premium_only: Boolean(game.is_premium_only),
        can_play: canPlayViaPremium || canPlayViaTickets,
        requires_premium: game.is_premium_only && !isPremium,
        tickets_needed: ticketsCost,
        tickets_available: userTickets,
        level_requirement: game.level || 1
      };
    });
    
    console.log(`[GAMES] Processed games with availability`);
    
    res.json({
      success: true,
      data: gamesWithAvailability
    });
  } catch (error) {
    console.error('[GAMES] Error getting games:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function startGame(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const gameId = parseInt(req.params.gameId as string);
    console.log('startGame called with gameId:', req.params.gameId);
    
    if (!gameId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid game ID' 
      });
    }
    
    await ensureGameSessionsColumnsExist(connection);
    
    await connection.beginTransaction();
    
    const games = await connection.execute(
      'SELECT * FROM games WHERE id = ? AND is_active = 1',
      [gameId]
    );
    
    if (((games as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Game not found' 
      });
    }
    
    const activeSessions = await connection.execute(
      `SELECT id FROM game_sessions 
       WHERE user_id = ? AND game_id = ? 
       AND completed_at IS NULL`,
      [userId, gameId]
    );
    
    if (((activeSessions as any)[0]).length > 0) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'You already have an active game session' 
      });
    }
    
    const result = await connection.execute(
      'INSERT INTO game_sessions (user_id, game_id, requires_tickets, tickets_used) VALUES (?, ?, FALSE, 0)',
      [userId, gameId]
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        session_id: (result[0] as any).insertId,
        game: games[0][0]
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error starting game:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function endGame(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { session_id, score } = req.body;
    
    if (!session_id || score === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: 'Session ID and score required' 
      });
    }
    
    await ensureUserColumnsExist(connection);
    await ensureGameSessionsColumnsExist(connection);
    
    await connection.beginTransaction();
    
    const userStatsCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'user_stats'
    `);
    
    if (((userStatsCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE user_stats (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          games_won INT DEFAULT 0,
          daily_tokens_earned INT DEFAULT 0,
          total_earned INT DEFAULT 0,
          farming_claims INT DEFAULT 0,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created user_stats table');
      
      await connection.execute(`
        INSERT INTO user_stats (user_id)
        SELECT id FROM users
      `);
    }
    
    const sessions = await connection.execute(
      `SELECT gs.*, g.name as game_name 
       FROM game_sessions gs
       JOIN games g ON gs.game_id = g.id
       WHERE gs.id = ? AND gs.user_id = ? AND gs.completed_at IS NULL`,
      [session_id, userId]
    );
    
    if (((sessions as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Active game session not found' 
      });
    }
    
    const session = (sessions as any)[0][0];
    
    const users = await connection.execute(
      'SELECT is_premium FROM users WHERE id = ?',
      [userId]
    );
    
    const isPremium = (users as any)[0][0].is_premium || false;
    const baseReward = Math.floor(score * 0.1);
    const tokensEarned = isPremium ? Math.floor(baseReward * 1.25) : baseReward;
    const duration = Math.floor((Date.now() - new Date(session.created_at).getTime()) / 1000);
    
    await connection.execute(
      `UPDATE game_sessions 
       SET score = ?, tokens_earned = ?, duration_seconds = ?, completed_at = NOW() 
       WHERE id = ?`,
      [score, tokensEarned, duration, session_id]
    );
    
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [tokensEarned, userId]
    );
    
    await connection.execute(`
      INSERT IGNORE INTO user_stats (user_id, games_won, total_earned, daily_tokens_earned)
      VALUES (?, 0, 0, 0)
    `, [userId]);
    
    await connection.execute(
      `UPDATE user_stats 
       SET games_won = games_won + 1, 
           total_earned = total_earned + ?,
           daily_tokens_earned = daily_tokens_earned + ?
       WHERE user_id = ?`,
      [tokensEarned, tokensEarned, userId]
    );
    
    const highScores = await connection.execute(
      `SELECT MAX(score) as high_score 
       FROM game_sessions 
       WHERE user_id = ? AND game_id = ?`,
      [userId, session.game_id]
    );
    
    const isNewHighScore = score > (highScores[0][0].high_score || 0);
    
    const message = isNewHighScore 
      ? `New high score in ${session.game_name}! Score: ${score}, Earned: ${tokensEarned} tokens`
      : `Game completed! Score: ${score}, Earned: ${tokensEarned} tokens`;
    
    await createNotification(userId, message, 'success');
    
    await checkGameAchievements(connection, userId);
    
    await connection.execute(
      `UPDATE user_stats 
       SET achievements_unlocked = (
         SELECT COUNT(*) FROM user_achievements WHERE user_id = ?
       )
       WHERE user_id = ?`,
      [userId, userId]
    );
    
    await connection.commit();
    
    try {
      await processReferralCommissionForUser(userId, tokensEarned);
    } catch (err) {
      console.error('Error processing referral commission:', err);
    }

    broadcastDailyStatsUpdate(userId);
    
    res.json({
      success: true,
      data: {
        score,
        tokens_earned: tokensEarned,
        duration_seconds: duration,
        is_new_high_score: isNewHighScore
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error ending game:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function getStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const gameId = req.params.gameId ? parseInt(req.params.gameId) : null;
    
    const connection = await getConnection();
    try {
      await ensureGameSessionsColumnsExist(connection);
      
      const gamesTableCheck = await connection.execute(`
        SELECT TABLE_NAME 
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = 'games'
      `);
      
      if (((gamesTableCheck as any)[0]).length === 0) {
        await connection.execute(`
          CREATE TABLE games (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            icon VARCHAR(50),
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        console.log('Created games table');
        
        await connection.execute(`
          INSERT INTO games (name, description, icon, is_active) VALUES
          ('Pizza Collector', 'Collect delicious pizzas and earn PZPNY tokens! Level-based game time.', '🍕', 1),
          ('Rocket Runner', 'Navigate through space obstacles and collect stars!', '🚀', 1),
          ('Treasure Hunt', 'Find hidden treasures and avoid traps!', '🗺️', 1),
          ('Memory Master', 'Test your memory with increasingly difficult patterns!', '🧠', 1),
          ('Speed Clicker', 'Click as fast as you can before time runs out!', '⚡', 1)
        `);
        
        connection.release();
        return res.json({
          success: true,
          data: []
        });
      }
    } finally {
      connection.release();
    }
    
    let query = `
      SELECT g.id, g.name, g.description, g.icon,
             COUNT(gs.id) as games_played,
             MAX(gs.score) as high_score,
             SUM(gs.tokens_earned) as total_tokens_earned,
             AVG(gs.score) as average_score,
             MAX(gs.completed_at) as last_played
      FROM games g
      LEFT JOIN game_sessions gs ON g.id = gs.game_id AND gs.user_id = ?
      WHERE g.is_active = 1
    `;
    
    let params = [userId];
    
    if (gameId) {
      query += ' AND g.id = ?';
      params.push(gameId);
    }
    
    query += ' GROUP BY g.id';
    
    try {
      const stats = await executeQuery(query, params);
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error executing game stats query:', error);
      const gamesOnly = await executeQuery(
        'SELECT id, name, description, icon FROM games WHERE is_active = 1',
        []
      );
      
      const emptyStats = gamesOnly.map((game: any) => ({
        ...game,
        games_played: 0,
        high_score: null,
        total_tokens_earned: 0,
        average_score: null,
        last_played: null
      }));
      
      res.json({
        success: true,
        data: emptyStats
      });
    }
  } catch (error) {
    console.error('Error getting game stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getHighScores(req: AuthRequest, res: Response) {
  try {
    const gameId = parseInt(req.params.gameId as string);
    const { limit = 10, time = 'all-time' } = req.query;
    
    if (!gameId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid game ID' 
      });
    }
    
    const connection = await getConnection();
    try {
      await ensureGameSessionsColumnsExist(connection);
    } finally {
      connection.release();
    }
    
    let timeFilter = '';
    switch(time) {
      case 'daily':
        timeFilter = 'AND gs.completed_at >= CURDATE()';
        break;
      case 'weekly':
        timeFilter = 'AND gs.completed_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)';
        break;
      case 'monthly':
        timeFilter = 'AND gs.completed_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)';
        break;
    }
    
    try {
      const highScores = await executeQuery(
        `SELECT u.username, u.avatar, gs.score, gs.tokens_earned, gs.completed_at
         FROM game_sessions gs
         JOIN users u ON gs.user_id = u.id
         WHERE gs.game_id = ? AND gs.completed_at IS NOT NULL ${timeFilter}
         ORDER BY gs.score DESC
         LIMIT ?`,
        [gameId, limit]
      );
      
      res.json({
        success: true,
        data: highScores
      });
    } catch (error) {
      console.error('Error executing high scores query:', error);
      res.json({
        success: true,
        data: []
      });
    }
  } catch (error) {
    console.error('Error getting high scores:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function checkGameAchievements(connection: any, userId: number) {
  try {
    const userStatsCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'user_stats'
    `);
    
    if (((userStatsCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE user_stats (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          games_won INT DEFAULT 0,
          daily_tokens_earned INT DEFAULT 0,
          total_earned INT DEFAULT 0,
          farming_claims INT DEFAULT 0,
          achievements_unlocked INT DEFAULT 0,
          tasks_completed INT DEFAULT 0,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created user_stats table');
      
      await connection.execute(`
        INSERT INTO user_stats (user_id)
        VALUES (?)
      `, [userId]);
    }
    
    const achievementsCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'achievements'
    `);
    
    if (((achievementsCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE achievements (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          icon VARCHAR(50),
          type VARCHAR(50) DEFAULT 'game',
          requirement_type VARCHAR(50),
          requirement_value INT DEFAULT 0,
          reward_tokens INT DEFAULT 0,
          tier VARCHAR(20) DEFAULT 'bronze',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('Created achievements table');
      
      await connection.execute(`
        INSERT INTO achievements (name, description, icon, type, requirement_type, requirement_value, reward_tokens, tier) VALUES
        ('First Steps', 'Complete your first task', '👶', 'task', 'tasks_completed', 1, 100, 'bronze'),
        ('Game Enthusiast', 'Win your first game', '🎮', 'game', 'games_won', 1, 200, 'bronze'),
        ('Pizza Pro', 'Win 10 pizza games', '🍕', 'game', 'games_won', 10, 1000, 'silver'),
        ('Game Master', 'Win 50 games total', '🏆', 'game', 'games_won', 50, 5000, 'gold'),
        ('Level 5', 'Reach level 5', '⭐', 'level', 'level', 5, 500, 'bronze'),
        ('Level 10', 'Reach level 10', '🌟', 'level', 'level', 10, 1500, 'silver'),
        ('Token Collector', 'Earn 10,000 tokens', '🪙', 'token', 'tokens', 10000, 2000, 'silver')
      `);
    }
    
    const userAchievementsCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'user_achievements'
    `);
    
    if (((userAchievementsCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE user_achievements (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          achievement_id INT NOT NULL,
          unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
          UNIQUE KEY unique_user_achievement (user_id, achievement_id)
        )
      `);
      console.log('Created user_achievements table');
    }
    
    await connection.execute(`
      INSERT IGNORE INTO user_stats (user_id, games_won, total_earned, daily_tokens_earned, achievements_unlocked, tasks_completed)
      VALUES (?, 0, 0, 0, 0, 0)
    `, [userId]);
    
    const gameStats = await connection.execute(
      'SELECT games_won, total_earned FROM user_stats WHERE user_id = ?',
      [userId]
    );
    
    const gamesWon = gameStats && ((gameStats as any)[0]).length > 0 ? (gameStats as any)[0][0].games_won : 0;
    const totalEarned = gameStats && ((gameStats as any)[0]).length > 0 ? (gameStats as any)[0][0].total_earned : 0;
    
    const userInfo = await connection.execute(
      'SELECT level, tokens FROM users WHERE id = ?',
      [userId]
    );
    const userLevel = userInfo && ((userInfo as any)[0]).length > 0 ? (userInfo as any)[0][0].level : 1;
    const userTokens = userInfo && ((userInfo as any)[0]).length > 0 ? (userInfo as any)[0][0].tokens : 0;
    
    console.log(`[ACHIEVEMENTS] Checking for user ${userId}: games_won=${gamesWon}, level=${userLevel}, tokens=${userTokens}`);
    
    const unlockAchievement = async (achievementName: string) => {
      try {
        const achievementCheck = await connection.execute(
          `SELECT id FROM achievements WHERE name = ?`,
          [achievementName]
        );
        
        if (((achievementCheck as any)[0]).length > 0) {
          const achievementId = ((achievementCheck as any)[0][0]).id;
          
          const result = await connection.execute(
            `INSERT IGNORE INTO user_achievements (user_id, achievement_id) 
             VALUES (?, ?)`,
            [userId, achievementId]
          );
          
          if ((result as any)[0].affectedRows > 0) {
            console.log(`[ACHIEVEMENTS] Unlocked achievement "${achievementName}" for user ${userId}`);
            return true;
          }
        }
      } catch (error) {
        console.error(`Error unlocking achievement ${achievementName}:`, error);
      }
      return false;
    };
    
    if (gamesWon >= 1) {
      await unlockAchievement('Game Enthusiast');
    }
    if (gamesWon >= 10) {
      await unlockAchievement('Pizza Pro');
    }
    if (gamesWon >= 50) {
      await unlockAchievement('Game Master');
    }
    if (userLevel >= 5) {
      await unlockAchievement('Level 5');
    }
    if (userLevel >= 10) {
      await unlockAchievement('Level 10');
    }
    if (userTokens >= 10000) {
      await unlockAchievement('Token Collector');
    }
    
  } catch (error) {
    console.error('Error checking game achievements:', error);
  }
}

async function ensureUserColumnsExist(connection: any) {
  try {
    const gameTicketsCheck = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'users' 
        AND COLUMN_NAME = 'game_tickets'
    `);
    
    if (((gameTicketsCheck as any)[0]).length === 0) {
      await connection.execute(`
        ALTER TABLE users 
        ADD COLUMN game_tickets INT DEFAULT 5 AFTER tokens
      `);
      console.log('Added game_tickets column to users table');
    }
    
    const lastTicketRefreshCheck = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'users' 
        AND COLUMN_NAME = 'last_ticket_refresh'
    `);
    
    if (((lastTicketRefreshCheck as any)[0]).length === 0) {
      await connection.execute(`
        ALTER TABLE users 
        ADD COLUMN last_ticket_refresh TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER game_tickets
      `);
      console.log('Added last_ticket_refresh column to users table');
    }
    
    const levelCheck = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'users' 
        AND COLUMN_NAME = 'level'
    `);
    
    if (((levelCheck as any)[0]).length === 0) {
      await connection.execute(`
        ALTER TABLE users 
        ADD COLUMN level INT DEFAULT 1 AFTER is_premium
      `);
      console.log('Added level column to users table');
    }
    
    return true;
  } catch (error) {
    console.error('Error ensuring user columns exist:', error);
    return false;
  }
}

async function ensureGameSessionsColumnsExist(connection: any) {
  try {
    const tableCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'game_sessions'
    `);
    
    if (((tableCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE game_sessions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          game_id INT NOT NULL,
          score INT,
          tokens_earned INT DEFAULT 0,
          duration_seconds INT,
          tickets_used INT DEFAULT 1,
          requires_tickets BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          completed_at TIMESTAMP NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created game_sessions table');
      return true;
    }
    
    const ticketsUsedCheck = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'game_sessions' 
        AND COLUMN_NAME = 'tickets_used'
    `);
    
    if (((ticketsUsedCheck as any)[0]).length === 0) {
      await connection.execute(`
        ALTER TABLE game_sessions 
        ADD COLUMN tickets_used INT DEFAULT 1 AFTER duration_seconds
      `);
      console.log('Added tickets_used column to game_sessions table');
    }
    
    const requiresTicketsCheck = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'game_sessions' 
        AND COLUMN_NAME = 'requires_tickets'
    `);
    
    if (((requiresTicketsCheck as any)[0]).length === 0) {
      await connection.execute(`
        ALTER TABLE game_sessions 
        ADD COLUMN requires_tickets BOOLEAN DEFAULT TRUE AFTER tickets_used
      `);
      console.log('Added requires_tickets column to game_sessions table');
    }
    
    return true;
  } catch (error) {
    console.error('Error ensuring game_sessions columns exist:', error);
    return false;
  }
}

async function ensureTicketTransactionsTableExists(connection: any) {
  try {
    const tableCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'game_ticket_transactions'
    `);
    
    if (((tableCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE game_ticket_transactions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          amount INT NOT NULL,
          transaction_type VARCHAR(20) NOT NULL,
          reference_id INT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created game_ticket_transactions table');
    }
    
    return true;
  } catch (error) {
    console.error('Error ensuring game_ticket_transactions table exists:', error);
    return false;
  }
}

async function ensureGamePricingTableExists(connection: any) {
  try {
    const tableCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'game_pricing'
    `);
    
    if (((tableCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE game_pricing (
          id INT AUTO_INCREMENT PRIMARY KEY,
          game_id INT NOT NULL,
          tickets_cost INT DEFAULT 1,
          token_cost INT DEFAULT 0,
          is_premium_only BOOLEAN DEFAULT FALSE,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      console.log('Created game_pricing table');
    }
    
    return true;
  } catch (error) {
    console.error('Error ensuring game_pricing table exists:', error);
    return false;
  }
}

export async function getTickets(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const connection = await getConnection();
    try {
      await ensureUserColumnsExist(connection);
      await ensureTicketTransactionsTableExists(connection);
    } finally {
      connection.release();
    }

    const users = await executeQuery(
      `SELECT 
        game_tickets, 
        last_ticket_refresh,
        is_premium,
        level
      FROM users 
      WHERE id = ?`,
      [userId]
    );
    
    if (!users.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = users[0] as any;
    
    const maxTickets = getLevelBasedMaxTickets(user.level || 1, user.is_premium);
    const refreshSeconds = getTicketRefreshTime(user.is_premium, user.level || 1);
    
    const lastRefresh = new Date(user.last_ticket_refresh || new Date(0)).getTime();
    const now = new Date().getTime();
    const nextRefreshTimestamp = lastRefresh + (refreshSeconds * 1000);
    const timeUntilRefresh = Math.max(0, nextRefreshTimestamp - now);
    const canRefresh = user.game_tickets < maxTickets && timeUntilRefresh <= 0;
    
    let transactions = [];
    try {
      transactions = await executeQuery(
        `SELECT 
           amount, 
           transaction_type, 
           created_at
         FROM game_ticket_transactions
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 10`,
        [userId]
      );
    } catch (err) {
      console.log('Could not get transactions, table might not exist yet:', err);
    }

    res.json({
      success: true,
      data: {
        tickets: user.game_tickets || 0,
        max_tickets: maxTickets,
        time_until_refresh: Math.ceil(timeUntilRefresh / 1000),
        refresh_interval_seconds: refreshSeconds,
        can_refresh: canRefresh,
        recent_transactions: transactions,
        is_premium: user.is_premium,
        level: user.level || 1,
        level_bonus: `Level ${user.level || 1}: +${Math.floor((user.level || 1) / 3)} max tickets`,
        refresh_time_hours: Math.round(refreshSeconds / 3600),
        refresh_bonus: user.is_premium 
          ? "Premium: Always 2h refresh" 
          : `Level ${user.level || 1}: ${Math.round(refreshSeconds / 3600)}h refresh time`
      }
    });
  } catch (error) {
    console.error('Error getting tickets:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function refreshTickets(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    
    await ensureUserColumnsExist(connection);
    await ensureTicketTransactionsTableExists(connection);
    
    await connection.beginTransaction();
    
    const users = await connection.execute(
      `SELECT 
        game_tickets, 
        last_ticket_refresh,
        is_premium,
        level
      FROM users 
      WHERE id = ?`,
      [userId]
    );
    
    if (((users as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const user = (users as any)[0][0];
    const game_tickets = user.game_tickets || 0;
    const last_ticket_refresh = user.last_ticket_refresh || new Date(0);
    
    const maxTickets = getLevelBasedMaxTickets(user.level || 1, user.is_premium);
    const refreshSeconds = getTicketRefreshTime(user.is_premium, user.level || 1);
    
    if (game_tickets >= maxTickets) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'You already have maximum tickets' 
      });
    }
    
    const lastRefresh = new Date(last_ticket_refresh).getTime();
    const now = new Date().getTime();
    const timeSinceRefresh = now - lastRefresh;
    
    if (timeSinceRefresh < refreshSeconds * 1000) {
      const timeRemaining = refreshSeconds - Math.floor(timeSinceRefresh / 1000);
      
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: `Cannot refresh yet. Please wait ${timeRemaining} seconds.` 
      });
    }
    
    const ticketsToAdd = maxTickets - game_tickets;
    
    await connection.execute(
      `UPDATE users 
       SET game_tickets = ?, last_ticket_refresh = NOW() 
       WHERE id = ?`,
      [maxTickets, userId]
    );
    
    await connection.execute(
      `INSERT INTO game_ticket_transactions 
       (user_id, amount, transaction_type) 
       VALUES (?, ?, ?)`,
      [userId, ticketsToAdd, 'refresh']
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        tickets_added: ticketsToAdd,
        total_tickets: maxTickets,
        next_refresh_seconds: refreshSeconds
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error refreshing tickets:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function purchaseTickets(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { amount } = req.body;
    
    if (!amount || amount <= 0 || amount > 10) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid ticket amount. Maximum 10 tickets per purchase.' 
      });
    }
    
    await ensureUserColumnsExist(connection);
    await ensureTicketTransactionsTableExists(connection);
    
    await connection.beginTransaction();
    
    const users = await connection.execute(
      'SELECT tokens, game_tickets FROM users WHERE id = ?',
      [userId]
    );
    
    if (((users as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const tokenBalance = (users as any)[0][0].tokens || 0;
    const currentTickets = (users as any)[0][0].game_tickets || 0;
    
    const tokenCost = amount * 50;
    
    if (tokenBalance < tokenCost) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: `Not enough tokens. Need ${tokenCost} tokens.` 
      });
    }
    
    await connection.execute(
      'UPDATE users SET tokens = tokens - ?, game_tickets = game_tickets + ? WHERE id = ?',
      [tokenCost, amount, userId]
    );
    
    await connection.execute(
      `INSERT INTO game_ticket_transactions 
       (user_id, amount, transaction_type) 
       VALUES (?, ?, ?)`,
      [userId, amount, 'purchase']
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        tickets_purchased: amount,
        tokens_spent: tokenCost,
        total_tickets: currentTickets + amount
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error purchasing tickets:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function startPizzaGame(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    console.log(`[PIZZA START] User ${userId} starting pizza game`);
    
    await ensureUserColumnsExist(connection);
    await ensureTicketTransactionsTableExists(connection);
    await ensureGameSessionsColumnsExist(connection);
    await ensureGamePricingTableExists(connection);
    
    await connection.beginTransaction();
    
    const gamesTableCheck = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'games'
    `);
    
    if (((gamesTableCheck as any)[0]).length === 0) {
      await connection.execute(`
        CREATE TABLE games (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          icon VARCHAR(50),
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('[PIZZA START] Created games table');
      
      await connection.execute(`
        INSERT INTO games (name, description, icon, is_active) VALUES
        ('Pizza Collector', 'Collect delicious pizzas and earn PZPNY tokens! Level-based game time.', '🍕', 1),
        ('Rocket Runner', 'Navigate through space obstacles and collect stars!', '🚀', 1),
        ('Treasure Hunt', 'Find hidden treasures and avoid traps!', '🗺️', 1),
        ('Memory Master', 'Test your memory with increasingly difficult patterns!', '🧠', 1),
        ('Speed Clicker', 'Click as fast as you can before time runs out!', '⚡', 1)
      `);
      
      await ensureGamePricingTableExists(connection);
      
      const createdGames = await connection.execute(`
        SELECT id, name FROM games ORDER BY id
      `);
      const gameIds = (createdGames as any)[0];
      
      for (const game of gameIds) {
        let ticketsCost = 1;
        let isPremiumOnly = false;
        
        if (game.name === 'Pizza Collector') {
          ticketsCost = 1;
          isPremiumOnly = false;
        } else if (game.name === 'Rocket Runner' || game.name === 'Treasure Hunt') {
          ticketsCost = 3;
          isPremiumOnly = true;
        } else if (game.name === 'Memory Master' || game.name === 'Speed Clicker') {
          ticketsCost = 5;
          isPremiumOnly = true;
        }
        
        await connection.execute(`
          INSERT INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only) 
          VALUES (?, ?, 0, ?) 
          ON DUPLICATE KEY UPDATE tickets_cost = VALUES(tickets_cost)
        `, [game.id, ticketsCost, isPremiumOnly]);
      }
    }
    
    console.log(`[PIZZA START] Looking for Pizza Collector game...`);
    const games = await connection.execute(
      `SELECT g.id, g.name, gp.tickets_cost, gp.is_premium_only
       FROM games g
       LEFT JOIN game_pricing gp ON g.id = gp.game_id
       WHERE g.name = ? AND g.is_active = 1`,
      ['Pizza Collector']
    );
    
    console.log(`[PIZZA START] Found ${((games as any)[0]).length} Pizza Collector games`);
    
    let gameId: number;
    let ticketsCost = 1;
    let isPremiumOnly = false;
    
    if (((games as any)[0]).length === 0) {
      console.log(`[PIZZA START] Pizza Collector not found, creating it...`);
      const createResult = await connection.execute(
        'INSERT INTO games (name, description, icon, is_active) VALUES (?, ?, ?, ?)',
        ['Pizza Collector', 'Collect delicious pizzas and earn PZPNY tokens! Level-based game time.', '🍕', 1]
      );
      
      gameId = (createResult[0] as any).insertId;
      console.log(`[PIZZA START] Created Pizza Collector with game_id=${gameId}`);
      
      await connection.execute(
        'INSERT INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only) VALUES (?, ?, ?, ?)',
        [gameId, 1, 0, false]
      );
      
      ticketsCost = 1;
      isPremiumOnly = false;
    } else {
      const game = (games as any)[0][0];
      gameId = game.id;
      ticketsCost = game.tickets_cost || 1;
      isPremiumOnly = game.is_premium_only || false;
      console.log(`[PIZZA START] Found Pizza Collector: gameId=${gameId}, ticketsCost=${ticketsCost}, isPremiumOnly=${isPremiumOnly}`);
    }
    
    const userInfo = await connection.execute(
      'SELECT game_tickets, is_premium FROM users WHERE id = ?',
      [userId]
    );
    
    const userTickets = (userInfo as any)[0][0].game_tickets || 0;
    const isPremium = (userInfo as any)[0][0].is_premium || false;
    
    if (isPremiumOnly && !isPremium) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: 'This game is for premium users only'
      });
    }
    
    if (ticketsCost > 0 && userTickets < ticketsCost && !isPremium) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Not enough tickets. Need ${ticketsCost} tickets, you have ${userTickets}.`
      });
    }
    
    // Check for active sessions - auto-complete old sessions that are older than 10 minutes
    const activeSessions = await connection.execute(
      `SELECT id, created_at FROM game_sessions 
       WHERE user_id = ? AND game_id = ? 
       AND completed_at IS NULL`,
      [userId, gameId]
    );
    
    if (((activeSessions as any)[0]).length > 0) {
      const session = (activeSessions as any)[0][0];
      const sessionAge = Date.now() - new Date(session.created_at).getTime();
      
      // If session is older than 10 minutes, auto-complete it
      if (sessionAge > 10 * 60 * 1000) {
        console.log(`[PIZZA COLLECTOR] Auto-completing old session ${session.id} for user ${userId}`);
        await connection.execute(
          `UPDATE game_sessions 
           SET score = 0, tokens_earned = 0, pizzas_collected = 0, duration_seconds = 0, completed_at = NOW() 
           WHERE id = ?`,
          [session.id]
        );
      } else {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'You already have an active Pizza Collector session. Please wait or refresh the page.',
          data: { session_id: session.id }
        });
      }
    }
    
    const shouldDeductTickets = ticketsCost > 0 && !(isPremium && isPremiumOnly);
    if (shouldDeductTickets) {
      await connection.execute(
        'UPDATE users SET game_tickets = game_tickets - ? WHERE id = ?',
        [ticketsCost, userId]
      );
      
      await connection.execute(
        `INSERT INTO game_ticket_transactions 
         (user_id, amount, transaction_type, reference_id) 
         VALUES (?, ?, ?, ?)`,
        [userId, -ticketsCost, 'game', gameId]
      );
    }
    
    console.log(`[PIZZA START] Creating game session for user ${userId}, game ${gameId}`);
    
    const result = await connection.execute(
      `INSERT INTO game_sessions 
       (user_id, game_id, tickets_used, requires_tickets) 
       VALUES (?, ?, ?, ?)`,
      [userId, gameId, shouldDeductTickets ? ticketsCost : 0, shouldDeductTickets]
    );
    
    const sessionId = (result[0] as any).insertId;
    console.log(`[PIZZA START] Game session created with ID: ${sessionId}`);
    
    await connection.commit();
    
    const responseData = {
      session_id: sessionId,
      game_id: gameId,
      tickets_used: shouldDeductTickets ? ticketsCost : 0,
      tickets_remaining: userTickets - (shouldDeductTickets ? ticketsCost : 0)
    };
    
    console.log(`[PIZZA START] User ${userId} game started successfully:`, responseData);
    
    res.json({
      success: true,
      data: responseData
    });
  } catch (error) {
    await connection.rollback();
    console.error('[PIZZA START] Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function endPizzaGame(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { session_id, score = 0, pizzas_collected = 0, bonus_experience = 0 } = req.body;
    
    console.log(`[PIZZA END] User ${userId}, Session ${session_id}, Score ${score}, Pizzas ${pizzas_collected}`);
    
    if (!session_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Session ID required' 
      });
    }
    
    await connection.beginTransaction();
    
    const [sessions] = await connection.execute(
      `SELECT gs.id, gs.user_id, gs.created_at, gs.completed_at, u.is_premium, u.level 
       FROM game_sessions gs
       JOIN users u ON gs.user_id = u.id
       WHERE gs.id = ? AND gs.user_id = ?`,
      [session_id, userId]
    );
    
    if (!sessions[0]) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Session not found' 
      });
    }
    
    const session = sessions[0];
    
    if (session.completed_at) {
      await connection.rollback();
      return res.json({
        success: true,
        data: {
          score: 0,
          tokens_earned: 0,
          pizzas_collected: 0,
          already_completed: true
        }
      });
    }
    
    let tokensEarned = Math.max(0, Math.floor(pizzas_collected));
    if (session.is_premium) {
      tokensEarned = Math.floor(tokensEarned * 2);
    }
    
    const experienceEarned = score;
    const duration = Math.floor((Date.now() - new Date(session.created_at).getTime()) / 1000);
    
    await connection.execute(
      `UPDATE game_sessions 
       SET score = ?, tokens_earned = ?, pizzas_collected = ?, 
           duration_seconds = ?, completed_at = NOW() 
       WHERE id = ?`,
      [score, tokensEarned, pizzas_collected, duration, session_id]
    );
    
    if (tokensEarned > 0 || experienceEarned > 0) {
      await connection.execute(
        'UPDATE users SET tokens = tokens + ?, experience = experience + ? WHERE id = ?',
        [tokensEarned, experienceEarned, userId]
      );
    }
    
    try {
      const levelResult = await updateUserLevel(userId, connection);
      await connection.commit();
      
      console.log(`[PIZZA END] Success - Tokens: ${tokensEarned}, XP: ${experienceEarned}`);
      
      res.json({
        success: true,
        data: {
          score,
          tokens_earned: tokensEarned,
          experience_earned: experienceEarned,
          bonus_experience,
          pizzas_collected,
          duration_seconds: duration,
          new_level: levelResult?.levelChanged ? levelResult.newLevel : null
        }
      });
    } catch (levelError) {
      await connection.commit();
      
      res.json({
        success: true,
        data: {
          score,
          tokens_earned: tokensEarned,
          experience_earned: experienceEarned,
          bonus_experience,
          pizzas_collected,
          duration_seconds: duration
        }
      });
    }
    
  } catch (error) {
    await connection.rollback();
    console.error('[PIZZA END] Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  } finally {
    connection.release();
  }
}

export async function checkActiveSession(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const gameId = parseInt(req.params.gameId as string);
    
    const sessions = await executeQuery(
      `SELECT id FROM game_sessions 
       WHERE user_id = ? AND game_id = ? AND completed_at IS NULL`,
      [userId, gameId]
    );
    
    res.json({
      success: true,
      data: {
        active: sessions.length > 0,
        session_id: sessions.length > 0 ? sessions[0].id : null
      }
    });
  } catch (error) {
    console.error('Error checking active session:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function cleanupActiveSessions(req: AuthRequest, res: Response) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const connection = await getConnection();
    
    const result = await connection.execute(
      `UPDATE game_sessions 
       SET score = 0, tokens_earned = 0, pizzas_collected = 0, duration_seconds = 0, completed_at = NOW() 
       WHERE user_id = ? AND completed_at IS NULL 
       AND created_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
      [userId]
    );
    
    const affectedRows = (result as any)[0].affectedRows;
    
    res.json({
      success: true,
      message: `Cleaned up ${affectedRows} active sessions`,
      data: { cleaned_sessions: affectedRows }
    });
  } catch (error) {
    console.error('Error cleaning up sessions:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
