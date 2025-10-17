// routes/debug.ts
import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getConnection } from '../config/database';

const router = Router();

// Debug login endpoint pouze pro development
router.post('/login', async (req: Request, res: Response) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ success: false, message: 'Debug endpoint not available in production' });
  }

  const connection = await getConnection();
  try {
    const { telegram_id = '123456789', username = 'debuguser' } = req.body;

    // Zkontrolovat, zda uživatel existuje
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE telegram_id = ?',
      [telegram_id]
    );

    let userId: number;
    
    if ((users as any).length === 0) {
      // Vytvořit testovacího uživatele
      const [result] = await connection.execute(
        `INSERT INTO users (
          telegram_id, username, first_name, last_name, avatar,
          tokens, presale_tokens, level, experience, referral_code
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          telegram_id,
          username,
          'Debug',
          'User',
          '🧑‍🔬',
          1000,
          0,
          1,
          0,
          'debug123'
        ]
      ) as any;
      
      userId = result.insertId;
      
      // Vytvořit farming session
      await connection.execute(
        'INSERT INTO farming_sessions (user_id) VALUES (?)',
        [userId]
      );
      
      // Vytvořit user stats
      await connection.execute(
        'INSERT INTO user_stats (user_id) VALUES (?)',
        [userId]
      );
    } else {
      userId = (users as any)[0].id;
    }

    // Načíst uživatele
    const [userData] = await connection.execute(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );
    
    const user = (userData as any)[0];

    // Vygenerovat JWT token
    const token = jwt.sign(
      { userId: user.id, telegram_id: user.telegram_id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        first_name: user.first_name,
        last_name: user.last_name,
        avatar: user.avatar,
        is_premium: Boolean(user.is_premium),
        tokens: Number(user.tokens),
        presale_tokens: Number(user.presale_tokens),
        level: Number(user.level),
        experience: Number(user.experience),
        referral_code: user.referral_code
      }
    });
  } catch (error) {
    console.error('Debug login error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Server error' 
    });
  } finally {
    connection.release();
  }
});

// Simple status endpoint
router.get('/status', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    server: 'pizzapenny-backend',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Add achievements endpoint
router.post('/add-achievements', async (req: Request, res: Response) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ success: false, message: 'Debug endpoint not available in production' });
  }

  const connection = await getConnection();
  try {
    // Add extended achievements
    const achievements = [
      ['First Click', 'Complete your first interaction in the app', '👆', 50, 'bronze', 'login', 1],
      ['Welcome Aboard', 'Create your account and get started', '🎉', 100, 'bronze', 'registration', 1],
      ['First Steps', 'Complete your first task', '👶', 100, 'bronze', 'tasks_completed', 1],
      ['Pizza Newbie', 'Play your first pizza game', '🍕', 150, 'bronze', 'games_played', 1],
      ['Social Starter', 'Invite your first friend', '👥', 200, 'bronze', 'referrals', 1],
      ['Token Collector', 'Collect your first 1,000 tokens', '🪙', 100, 'bronze', 'tokens', 1000],
      ['Task Expert', 'Complete 10 tasks', '📋', 500, 'silver', 'tasks_completed', 10],
      ['Pizza Enthusiast', 'Win 5 pizza games', '🍕', 750, 'silver', 'games_won', 5],
      ['Social Butterfly', 'Invite 5 friends to join', '🦋', 1000, 'silver', 'referrals', 5],
      ['Token Hoarder', 'Accumulate 10,000 tokens', '💰', 1000, 'silver', 'tokens', 10000],
      ['Level Up', 'Reach level 5', '⭐', 800, 'silver', 'level', 5],
      ['Task Master', 'Complete 50 tasks', '🏆', 2500, 'gold', 'tasks_completed', 50],
      ['Pizza Champion', 'Win 25 pizza games', '🏅', 3000, 'gold', 'games_won', 25],
      ['Network Builder', 'Invite 25 friends', '🌐', 5000, 'gold', 'referrals', 25],
      ['Token Millionaire', 'Accumulate 100,000 tokens', '💸', 10000, 'gold', 'tokens', 100000],
      ['Level Champion', 'Reach level 15', '🌟', 5000, 'gold', 'level', 15],
      ['Task Legend', 'Complete 100 tasks', '👑', 10000, 'platinum', 'tasks_completed', 100],
      ['Pizza Master', 'Win 100 pizza games', '🍕', 15000, 'platinum', 'games_won', 100],
      ['Community Leader', 'Invite 100 friends', '👥', 25000, 'platinum', 'referrals', 100],
      ['Token Tycoon', 'Accumulate 1,000,000 tokens', '🤑', 50000, 'platinum', 'tokens', 1000000],
      ['Level Master', 'Reach level 30', '✨', 25000, 'platinum', 'level', 30],
      ['Premium Member', 'Upgrade to Premium status', '⭐', 10000, 'special', 'is_premium', 1],
    ];

    let added = 0;
    for (const ach of achievements) {
      try {
        await connection.execute(
          `INSERT IGNORE INTO achievements (name, description, icon, reward_tokens, tier, requirement_type, requirement_value) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          ach
        );
        added++;
      } catch (error) {
        console.log(`Skipped achievement ${ach[0]}:`, error);
      }
    }

    return res.json({
      success: true,
      message: `Added ${added} achievements`,
      total_processed: achievements.length
    });
  } catch (error) {
    console.error('Add achievements error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Server error' 
    });
  } finally {
    connection.release();
  }
});

// Update user game tickets - admin only
router.post('/update-user-tickets', async (req: Request, res: Response) => {
  try {
    const { username, tickets } = req.body;
    
    if (!username || tickets === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Username and tickets are required'
      });
    }
    
    const connection = await getConnection();
    
    try {
      // Find user by username
      const [users] = await connection.execute(
        'SELECT id, username, game_tickets FROM users WHERE username = ?',
        [username]
      );
      
      if (!users || (users as any).length === 0) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      
      const user = (users as any)[0];
      console.log(`[DEBUG] Found user ${username} with ${user.game_tickets} tickets`);
      
      // Update tickets
      await connection.execute(
        'UPDATE users SET game_tickets = ? WHERE username = ?',
        [tickets, username]
      );
      
      console.log(`[DEBUG] Updated user ${username} tickets from ${user.game_tickets} to ${tickets}`);
      
      res.json({
        success: true,
        message: `Updated ${username} tickets from ${user.game_tickets} to ${tickets}`,
        data: {
          username: username,
          old_tickets: user.game_tickets,
          new_tickets: tickets
        }
      });
      
    } finally {
      connection.release();
    }
    
  } catch (error) {
    console.error('Error updating user tickets:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;