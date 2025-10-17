// server-simple.ts
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { executeQuery, getConnection } from './config/database';

dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Telegram login
app.post('/api/auth/telegram', async (req, res) => {
  const connection = await getConnection();
  
  try {
    const { telegram_id, username } = req.body;
    
    // Check if user exists
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE telegram_id = ?',
      [telegram_id]
    );
    
    let user;
    
    if ((users as any).length === 0) {
      // Create new user
      const [result] = await connection.execute(
        'INSERT INTO users (telegram_id, username, tokens, level, experience) VALUES (?, ?, ?, ?, ?)',
        [telegram_id, username, 100, 1, 0]
      );
      
      const userId = (result as any).insertId;
      
      // Get created user
      const [newUsers] = await connection.execute(
        'SELECT * FROM users WHERE id = ?',
        [userId]
      );
      
      user = (newUsers as any)[0];
    } else {
      user = (users as any)[0];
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
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        tokens: user.tokens,
        level: user.level,
        experience: user.experience,
        is_premium: user.is_premium,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  } finally {
    connection.release();
  }
});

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
  res.json([]);
});

// Get friends
app.get('/api/friends', async (req, res) => {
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
    
    const connection = await getConnection();
    try {
      const [users] = await connection.execute(
        'SELECT * FROM users WHERE id = ?',
        [decoded.userId]
      );
      
      const user = (users as any)[0];
      
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      
      res.json({
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        tokens: user.tokens,
        level: user.level,
        experience: user.experience,
        is_premium: user.is_premium,
        avatar: user.avatar
      });
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(403).json({ success: false, message: 'Invalid token' });
  }
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});