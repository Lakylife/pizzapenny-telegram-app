// server-mysql.ts
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

dotenv.config();

const app = express();

// Type definitions
interface JwtPayload {
  userId: number;
}

// MySQL connection pool
const pool = mysql.createPool({
  host: '127.0.0.1',
  user: 'pizzapenny_user',
  password: 'PizzaPennySecure!2024',
  database: 'pizza_penny',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// CORS logging middleware
app.use((req, res, next) => {
  console.log('Request from:', req.headers.origin);
  console.log('Method:', req.method);
  console.log('Path:', req.path);
  next();
});

// Middleware
app.use(cors({
  origin: ['https://pizzapenny.com', 'https://mini.pizzapenny.com'],
  credentials: true,
  optionsSuccessStatus: 200
}));
app.use(express.json());

// Health check
app.get('/health', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString(), db: 'connected' });
  } catch (error) {
    res.json({ status: 'error', timestamp: new Date().toISOString(), db: 'disconnected' });
  }
});

// Telegram login
app.post('/api/auth/telegram', async (req, res) => {
  console.log('===== AUTH REQUEST =====');
  console.log('Headers:', req.headers);
  console.log('Body:', req.body);
  console.log('Origin:', req.headers.origin);
  
  const connection = await pool.getConnection();
  
  try {
    const { telegram_id, username } = req.body;
    console.log('Telegram ID:', telegram_id, 'Username:', username);
    
    // Check if user exists
    const [users] = await connection.execute<any[]>(
      'SELECT * FROM users WHERE telegram_id = ?',
      [telegram_id]
    );
    
    let user;
    
    if (users.length === 0) {
      // Create new user - generate unique ID to avoid conflict
      const uniqueId = Math.floor(Math.random() * 900000000) + 100000000;
      
      // Check if username exists before inserting
      const [existingUsers] = await connection.execute<any[]>(
        'SELECT id FROM users WHERE username = ?',
        [username]
      );
      
      // If username exists, append telegram_id to make it unique
      const finalUsername = existingUsers.length > 0 ? `${username}_${telegram_id}` : username;
      
      const [result] = await connection.execute<any>(
        'INSERT INTO users (telegram_id, username, tokens, level, experience, avatar, id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [telegram_id, finalUsername, 100, 1, 0, '🍕', uniqueId]
      );
      
      // Get created user using the unique ID we generated
      const [newUsers] = await connection.execute<any[]>(
        'SELECT * FROM users WHERE id = ?',
        [uniqueId]
      );
      
      if (newUsers.length === 0) {
        throw new Error('Failed to create user');
      }
      
      user = newUsers[0];
    } else {
      user = users[0];
    }
    
    // Generate JWT
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '24h' }
    );
    
    res.json({
      success: true,
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        tokens: user.tokens,
        level: user.level,
        experience: user.experience,
        avatar: user.avatar,
        is_premium: user.is_premium
      },
      token
    });
  } catch (error) {
    console.error('Error in /api/auth/telegram:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to authenticate',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  } finally {
    connection.release();
  }
});

// Get user profile endpoint
app.get('/api/user/profile', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'No token provided' 
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    const [users] = await pool.execute<any[]>(
      `SELECT u.*, us.total_earned, us.total_staked, us.farming_hours, 
              us.tasks_completed, us.games_won, us.achievements_unlocked,
              us.daily_tokens_earned
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.id = ?`,
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    const user = users[0];
    res.json({ 
      success: true, 
      data: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        wallet_address: user.wallet_address,
        is_premium: user.is_premium || false,
        tokens: user.tokens || 0,
        level: user.level || 1,
        experience: user.experience || 0,
        avatar: user.avatar || '🍕',
        daily_streak: user.daily_streak || 0,
        last_daily_claim: user.last_daily_claim,
        total_earned: user.total_earned || 0,
        total_staked: user.total_staked || 0,
        farming_hours: user.farming_hours || 0,
        tasks_completed: user.tasks_completed || 0,
        games_won: user.games_won || 0,
        achievements_unlocked: user.achievements_unlocked || 0,
        daily_tokens_earned: user.daily_tokens_earned || 0,
        created_at: user.created_at,
        updated_at: user.updated_at
      }
    });
  } catch (error) {
    console.error('Error in /api/user/profile:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch profile' 
    });
  }
});

// Get farming status endpoint
app.get('/api/farming/status', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json({
        isActive: false,
        claimableTokens: 0,
        remainingTime: 0
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    const [sessions] = await pool.execute<any[]>(
      'SELECT * FROM farming_sessions WHERE user_id = ? AND is_active = 1',
      [userId]
    );
    
    if (sessions.length > 0) {
      const session = sessions[0];
      const elapsedTime = Date.now() - new Date(session.start_time).getTime();
      const remainingTime = Math.max(0, 28800000 - elapsedTime); // 8 hours in ms
      
      res.json({
        isActive: true,
        claimableTokens: Math.floor(elapsedTime / 1000 / 60), // 1 token per minute
        remainingTime: Math.floor(remainingTime / 1000)
      });
    } else {
      res.json({
        isActive: false,
        claimableTokens: 0,
        remainingTime: 0
      });
    }
  } catch (error) {
    res.json({
      isActive: false,
      claimableTokens: 0,
      remainingTime: 0
    });
  }
});

// Get notifications
app.get('/api/notifications', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json([]);
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    const [notifications] = await pool.execute<any[]>(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
      [userId]
    );
    
    res.json(notifications);
  } catch (error) {
    res.json([]);
  }
});

// Get game stats endpoint  
app.get('/api/games/stats', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json({
        pizzaRunner: { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
        tokenClicker: { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
        farmingSim: { level: 0, tokensEarned: 0, lastPlayed: 'Never' }
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Fetch game stats from database
    const [gameStats] = await pool.execute<any[]>(
      'SELECT * FROM game_stats WHERE user_id = ?',
      [userId]
    );
    
    // Return formatted stats or defaults
    res.json({
      pizzaRunner: gameStats[0]?.pizza_runner || { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
      tokenClicker: gameStats[0]?.token_clicker || { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
      farmingSim: gameStats[0]?.farming_sim || { level: 0, tokensEarned: 0, lastPlayed: 'Never' }
    });
  } catch (error) {
    res.json({
      pizzaRunner: { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
      tokenClicker: { highScore: 0, tokensEarned: 0, lastPlayed: 'Never' },
      farmingSim: { level: 0, tokensEarned: 0, lastPlayed: 'Never' }
    });
  }
});

// Start farming session
app.post('/api/farming/start', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Create or update farming session
    await pool.execute(
      'INSERT INTO farming_sessions (user_id, start_time, is_active) VALUES (?, NOW(), 1) ON DUPLICATE KEY UPDATE start_time = NOW(), is_active = 1',
      [userId]
    );
    
    res.json({ 
      success: true, 
      startTime: new Date().toISOString(),
      duration: 28800000 // 8 hours
    });
  } catch (error) {
    console.error('Error starting farming:', error);
    res.status(500).json({ success: false, message: 'Failed to start farming', error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// Claim farming rewards
app.post('/api/farming/claim', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Calculate rewards and update user tokens
    const [sessions] = await pool.execute<any[]>(
      'SELECT * FROM farming_sessions WHERE user_id = ? AND is_active = 1',
      [userId]
    );
    
    if (sessions.length > 0) {
      const session = sessions[0];
      const elapsedTime = Date.now() - new Date(session.start_time).getTime();
      const tokensEarned = Math.floor(elapsedTime / 1000 / 60); // 1 token per minute
      
      // Update user tokens
      await pool.execute(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [tokensEarned, userId]
      );
      
      // Mark session as claimed
      await pool.execute(
        'UPDATE farming_sessions SET is_active = 0 WHERE user_id = ?',
        [userId]
      );
      
      res.json({ success: true, tokensEarned });
    } else {
      res.json({ success: false, message: 'No active farming session' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to claim rewards' });
  }
});

// Stop farming
app.post('/api/farming/stop', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    await pool.execute(
      'UPDATE farming_sessions SET is_active = 0 WHERE user_id = ?',
      [userId]
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to stop farming' });
  }
});

// Complete task
app.post('/api/tasks/:taskId/complete', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    const { taskId } = req.params;
    
    // Check if task exists
    const [tasks] = await pool.execute<any[]>(
      'SELECT * FROM tasks WHERE id = ?',
      [taskId]
    );
    
    if (tasks.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    
    const task = tasks[0];
    
    // Mark task as completed
    await pool.execute(
      'INSERT INTO tasks_completed (user_id, task_id, completed_at) VALUES (?, ?, NOW())',
      [userId, taskId]
    );
    
    // Award tokens
    await pool.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [task.reward, userId]
    );
    
    res.json({ success: true, reward: task.reward });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to complete task' });
  }
});

// Get leaderboard
app.get('/api/leaderboard', async (req, res) => {
  try {
    const { timeframe = 'all', limit = 100 } = req.query;
    
    let query = 'SELECT id, username, tokens, level, avatar FROM users ORDER BY tokens DESC LIMIT ?';
    
    const [users] = await pool.execute<any[]>(query, [limit]);
    
    res.json({
      timeframe,
      users: users.map((user: any, index: number) => ({
        rank: index + 1,
        id: user.id,
        username: user.username,
        tokens: user.tokens,
        level: user.level,
        avatar: user.avatar
      }))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Get staking stats
app.get('/api/staking/stats', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    res.json({
      plans: [
        { id: 1, name: 'Basic', duration: 7, apy: 50, minAmount: 1000 },
        { id: 2, name: 'Standard', duration: 14, apy: 75, minAmount: 5000 },
        { id: 3, name: 'Premium', duration: 30, apy: 100, minAmount: 10000 }
      ],
      totalStaked: 500000,
      activeStakers: 1234,
      averageApy: 75
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch staking stats' });
  }
});

// Get user's stakes
app.get('/api/staking/my-stakes', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json([]);
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    const [stakes] = await pool.execute<any[]>(
      'SELECT * FROM stakes WHERE user_id = ?',
      [userId]
    );
    
    res.json(stakes);
  } catch (error) {
    res.json([]);
  }
});

// Create stake
app.post('/api/staking/create', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    const { planId, amount } = req.body;
    
    // Deduct tokens from user
    await pool.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ? AND tokens >= ?',
      [amount, userId, amount]
    );
    
    // Create stake
    await pool.execute(
      'INSERT INTO stakes (user_id, plan_id, amount, created_at, expires_at) VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY))',
      [userId, planId, amount, planId === 1 ? 7 : planId === 2 ? 14 : 30]
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create stake' });
  }
});

// Upgrade to premium
app.post('/api/user/upgrade-premium', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    const PREMIUM_COST = 5000;
    
    // Check if user has enough tokens
    const [users] = await pool.execute<any[]>(
      'SELECT tokens FROM users WHERE id = ?',
      [userId]
    );
    
    if (users[0].tokens < PREMIUM_COST) {
      return res.status(400).json({ success: false, message: 'Insufficient tokens' });
    }
    
    // Deduct tokens and upgrade to premium
    await pool.execute(
      'UPDATE users SET tokens = tokens - ?, is_premium = 1 WHERE id = ?',
      [PREMIUM_COST, userId]
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to upgrade' });
  }
});

// Get user data - Modified to use proper types
app.get('/api/user', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Fetch user data
    const [users] = await pool.execute<any[]>(
      'SELECT id, telegram_id, username, tokens, level, experience, avatar FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = users[0];
    
    res.json({
      id: user.id,
      telegram_id: user.telegram_id,
      username: user.username,
      tokens: user.tokens,
      level: user.level,
      experience: user.experience,
      avatar: user.avatar,
      is_premium: user.is_premium || false
    });
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// Get token stats
app.get('/api/tokens/stats', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    // Return mock data for now
    res.json({
      totalSupply: 1000000000,
      presaleStatistics: [
        { round: 1, allocated: 250000000, sold: 250000000, price: 0.001, status: 'completed', participants: 4321 },
        { round: 2, allocated: 250000000, sold: 62500000, price: 0.002, status: 'active', participants: 1234 },
        { round: 3, allocated: 250000000, sold: 0, price: 0.003, status: 'upcoming', participants: 0 }
      ],
      freeDistribution: { 
        total: 50000000, 
        distributed: 12500000, 
        categories: { 
          tasks: 5000000, 
          farming: 4000000, 
          referrals: 3500000 
        } 
      },
      stakingPool: 100000000,
      teamAndAdvisors: 150000000
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get daily stats
app.get('/api/stats/daily', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json({
        data: {
          tokensEarned: 0,
          tasksCompleted: 0,
          xpEarned: 0,
          percentageChanges: { tokens: 0, tasks: 0, xp: 0 }
        }
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Return mock daily stats for now
    res.json({
      data: {
        tokensEarned: 2450,
        tasksCompleted: 3,
        xpEarned: 1200,
        percentageChanges: { tokens: 15, tasks: 2, xp: 28 }
      }
    });
  } catch (error) {
    res.json({
      data: {
        tokensEarned: 0,
        tasksCompleted: 0,
        xpEarned: 0,
        percentageChanges: { tokens: 0, tasks: 0, xp: 0 }
      }
    });
  }
});

// Tasks endpoint
app.get('/api/tasks', async (req, res) => {
  console.log('Tasks endpoint called');
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    console.log('Token:', token ? 'present' : 'missing');
    
    if (!token) {
      console.log('No token, returning empty array');
      return res.json([]);
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    console.log('Decoded userId:', userId);
    
    // Get user's tasks using existing table structure
    const [tasks] = await pool.execute<any[]>(
      `SELECT t.id, t.icon, t.title, t.token_reward as reward, t.link,
              CASE WHEN tc.completed_at IS NOT NULL THEN 1 ELSE 0 END as completed,
              t.required_friends, t.required_tasks, t.required_tokens,
              CASE 
                WHEN t.link IS NOT NULL THEN 'social'
                WHEN t.required_friends > 0 THEN 'referral'
                WHEN t.required_tasks > 0 THEN 'tasks'
                WHEN t.required_tokens > 0 THEN 'staking'
                ELSE 'game'
              END as category
       FROM tasks t
       LEFT JOIN tasks_completed tc ON t.id = tc.task_id AND tc.user_id = ?
       ORDER BY t.priority, t.id`,
      [userId]
    );
    
    console.log('Raw tasks from DB:', tasks);
    
    // Map to frontend format
    const formattedTasks = tasks.map(task => ({
      id: task.id,
      title: task.title,
      description: task.title, // Use title as description since description column doesn't exist
      reward: task.reward,
      completed: task.completed === 1,
      category: task.category,
      icon: mapTaskIcon(task.icon, task.category),
      progress: task.completed ? 1 : 0, // Simple progress: 0 or 1
      maxProgress: 1 // All tasks have max progress of 1 for now
    }));
    
    console.log('Formatted tasks:', formattedTasks);
    res.json(formattedTasks);
  } catch (error) {
    console.error('Error in tasks endpoint:', error);
    res.json([]);
  }
});

// Helper function to map icons
function mapTaskIcon(icon: string, category: string): string {
  const iconMap: any = {
    'BsTelegram': '📱',
    'BsTwitterX': '🐦',
    'BsYoutube': '📹',
    'BsDiscord': '💬',
    'BsInstagram': '📷',
    'PiPizzaDuotone': '🍕',
    'Gamepad2': '🎮',
    'Users': '👥',
    'Calendar': '📅',
    'Zap': '💎',
    'Flame': '🌾'
  };
  
  const categoryIcons: any = {
    'social': '📱',
    'game': '🎮',
    'referral': '👥',
    'daily': '📅',
    'staking': '💎',
    'farming': '🌾',
    'tasks': '🎯'
  };
  
  return iconMap[icon] || categoryIcons[category] || '🎯';
}

// Friends endpoint
app.get('/api/friends', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json([]);
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Get user's friends (using referrals table)
    const [friends] = await pool.execute<any[]>(
      `SELECT u.id, u.telegram_id, u.username, u.level, u.tokens
       FROM referrals r
       JOIN users u ON r.referred_user_id = u.id
       WHERE r.user_id = ?`,
      [userId]
    );
    
    res.json(friends);
  } catch (error) {
    res.json([]);
  }
});

// Friend requests endpoint
app.get('/api/friends/requests', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.json({ pending: [], sent: [] });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    
    // Get pending requests
    const [pending] = await pool.execute<any[]>(
      `SELECT fr.id, u.telegram_id, u.username, u.avatar
       FROM friend_requests fr
       JOIN users u ON fr.sender_id = u.id
       WHERE fr.receiver_id = ? AND fr.status = 'PENDING'`,
      [userId]
    );
    
    // Get sent requests
    const [sent] = await pool.execute<any[]>(
      `SELECT fr.id, u.telegram_id, u.username, u.avatar
       FROM friend_requests fr
       JOIN users u ON fr.receiver_id = u.id
       WHERE fr.sender_id = ? AND fr.status = 'PENDING'`,
      [userId]
    );
    
    res.json({ pending, sent });
  } catch (error) {
    res.json({ pending: [], sent: [] });
  }
});

// Send friend request
app.post('/api/friends/send-request', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    const userId = decoded.userId;
    const { username } = req.body;
    
    // Find user by username
    const [users] = await pool.execute<any[]>(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const friendId = users[0].id;
    
    // Create friend request
    await pool.execute(
      'INSERT INTO friend_requests (sender_id, receiver_id, status) VALUES (?, ?, ?)',
      [userId, friendId, 'PENDING']
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to send request' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('CORS origins:', ['https://pizzapenny.com', 'https://mini.pizzapenny.com']);
  console.log('DB config:', {
    host: '127.0.0.1',
    database: 'pizza_penny',
    user: 'pizzapenny_user'
  });
  console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'configured' : 'using default');
});