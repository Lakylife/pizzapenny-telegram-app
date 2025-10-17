// server-dev.ts
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { bot, setupWebhook } from './telegram-bot';

dotenv.config();

const app = express();

// In-memory database for development
const users = new Map();
const notifications = new Map();
const tasks = [];

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));
app.use(express.json());

// Telegram webhook endpoint
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
app.post(`/bot${TELEGRAM_BOT_TOKEN}`, (req, res) => {
  console.log('Received webhook from Telegram:', JSON.stringify(req.body, null, 2));
  bot.processUpdate(req.body);
  res.sendStatus(200);
});

// Set up webhook on server start
if (TELEGRAM_BOT_TOKEN) {
  setupWebhook();
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Telegram login (support both routes like production)
app.post('/api/auth/telegram', async (req, res) => {
  handleAuth(req, res);
});

app.post('/api/auth/login', async (req, res) => {
  handleAuth(req, res);
});

async function handleAuth(req: express.Request, res: express.Response) {
  try {
    const { telegram_id, username } = req.body;
    
    // Check if user exists
    let user = users.get(telegram_id);
    
    if (!user) {
      // Create new user
      user = {
        id: users.size + 1,
        telegram_id,
        username,
        tokens: 100,
        level: 1,
        experience: 0,
        is_premium: false,
        avatar: '🍕'
      };
      users.set(telegram_id, user);
    }
    
    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, telegram_id: user.telegram_id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '30d' }
    );
    
    res.json({
      success: true,
      token,
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
}

// Get farming status
app.get('/api/farming/status', async (req, res) => {
  res.json({
    isActive: false,
    claimableTokens: 0,
    remainingTime: 0
  });
});

// Get notifications
app.get('/api/notifications', async (req, res) => {
  res.json([]);
});

// Get tasks
app.get('/api/tasks', async (req, res) => {
  res.json([
    {
      id: 1,
      title: 'Welcome Task',
      description: 'Complete your first task',
      reward: 50,
      category: 'daily',
      completed: false,
      progress: 0,
      maxProgress: 1
    }
  ]);
});

// Get friends
app.get('/api/friends', async (req, res) => {
  res.json([]);
});

// Get user referral stats
app.get('/api/user/referral-stats', async (req, res) => {
  res.json({
    totalReferrals: 0,
    activeReferrals: 0,
    totalEarnings: 0,
    referralCode: 'ABC123',
    referralLink: 'https://t.me/pizzapenybot?start=ABC123'
  });
});

// Get leaderboard  
app.get('/api/leaderboard', async (req, res) => {
  res.json([]);
});

// Get user profile
app.get('/api/user/profile', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ success: false, message: 'No token' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    
    // Find user by telegram_id
    const user = users.get(decoded.telegram_id);
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    res.json({
      ...user,
      stats: {
        totalEarned: 0,
        totalStaked: 0,
        totalReferrals: 0,
        farmingHours: 0,
        tasksCompleted: 0,
        gamesWon: 0,
        achievementsUnlocked: 0
      },
      achievements: []
    });
  } catch (error) {
    res.status(403).json({ success: false, message: 'Invalid token' });
  }
});

// Shop endpoints
app.get('/api/shop/stats', async (req, res) => {
  res.json({
    totalListings: 0,
    totalVolume: 0,
    activeListings: 0,
    floorPrice: 0
  });
});

app.get('/api/shop/listings', async (req, res) => {
  res.json([]);
});

app.get('/api/shop/my-listings', async (req, res) => {
  res.json([]);
});

// Staking endpoints
app.get('/api/staking/stats', async (req, res) => {
  res.json({
    totalStaked: 0,
    totalRewards: 0,
    apy: 0,
    activeStakers: 0
  });
});

app.get('/api/staking/my-stakes', async (req, res) => {
  res.json([]);
});

app.get('/api/staking/pools', async (req, res) => {
  res.json([
    {
      id: 1,
      name: '30 Day Pool',
      duration: 30,
      apy: 10,
      minStake: 100,
      maxStake: 10000,
      totalStaked: 0
    },
    {
      id: 2,
      name: '90 Day Pool',
      duration: 90,
      apy: 25,
      minStake: 500,
      maxStake: 50000,
      totalStaked: 0
    }
  ]);
});

// Games endpoints
app.get('/api/games', async (req, res) => {
  res.json([
    {
      id: 1,
      name: 'Pizza Flip',
      type: 'coin-flip',
      minBet: 10,
      maxBet: 1000,
      active: true
    },
    {
      id: 2,
      name: 'Lucky Wheel',
      type: 'wheel',
      minBet: 50,
      maxBet: 5000,
      active: true
    }
  ]);
});

app.get('/api/games/stats', async (req, res) => {
  res.json({
    totalPlayed: 0,
    totalWon: 0,
    totalLost: 0,
    winRate: 0
  });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} (development mode with in-memory database)`);
});