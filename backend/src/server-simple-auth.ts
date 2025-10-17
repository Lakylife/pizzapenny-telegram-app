// server-simple-auth.ts
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 5000;

// In-memory fallback if MySQL fails
let inMemoryUsers = new Map();

// MySQL pool configuration
let pool: mysql.Pool | null = null;

async function getPool() {
  if (!pool) {
    try {
      pool = mysql.createPool({
        host: '127.0.0.1',
        user: 'lakylife',
        password: '@LakylifE*159',
        database: 'lakylife_db',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
      console.log('MySQL pool created successfully');
    } catch (error) {
      console.error('Failed to create MySQL pool:', error);
    }
  }
  return pool;
}

// Middleware
app.use(cors({
  origin: ['https://pizzapenny.com', 'https://mini.pizzapenny.com', 'https://api3.pizzapenny.com'],
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Telegram authentication
app.post('/api/auth/telegram', async (req, res) => {
  console.log('AUTH REQUEST:', req.body);
  
  try {
    const { telegram_id, username } = req.body;
    
    if (!telegram_id || !username) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing telegram_id or username' 
      });
    }
    
    let user;
    
    // Try MySQL first
    const dbPool = await getPool();
    if (dbPool) {
      try {
        const connection = await dbPool.getConnection();
        
        try {
          // Check if user exists
          const [users] = await connection.execute<any[]>(
            'SELECT * FROM lakylife_db.users WHERE telegram_id = ?',
            [telegram_id]
          );
          
          if (users.length === 0) {
            // Create new user
            const [result] = await connection.execute<any>(
              'INSERT INTO lakylife_db.users (telegram_id, username, tokens, level, experience, avatar, is_premium) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [telegram_id, username, 100, 1, 0, '🍕', 0]
            );
            
            const [newUsers] = await connection.execute<any[]>(
              'SELECT * FROM lakylife_db.users WHERE telegram_id = ?',
              [telegram_id]
            );
            
            user = newUsers[0];
          } else {
            user = users[0];
          }
        } finally {
          connection.release();
        }
      } catch (dbError) {
        console.error('Database error:', dbError);
        // Fall back to in-memory
        user = inMemoryUsers.get(telegram_id) || {
          id: Date.now(),
          telegram_id,
          username,
          tokens: 100,
          level: 1,
          experience: 0,
          avatar: '🍕',
          is_premium: 0
        };
        inMemoryUsers.set(telegram_id, user);
      }
    } else {
      // Use in-memory storage
      user = inMemoryUsers.get(telegram_id) || {
        id: Date.now(),
        telegram_id,
        username,
        tokens: 100,
        level: 1,
        experience: 0,
        avatar: '🍕',
        is_premium: 0
      };
      inMemoryUsers.set(telegram_id, user);
    }
    
    // Generate JWT
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );
    
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        tokens: user.tokens || 100,
        level: user.level || 1,
        experience: user.experience || 0,
        is_premium: user.is_premium || false,
        avatar: user.avatar || '🍕'
      }
    });
  } catch (error) {
    console.error('Auth error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to authenticate',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// User profile
app.get('/api/user/profile', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as any;
    const userId = decoded.userId;
    
    let user;
    
    // Try MySQL first
    const dbPool = await getPool();
    if (dbPool) {
      try {
        const [users] = await dbPool.execute<any[]>(
          'SELECT * FROM lakylife_db.users WHERE id = ?',
          [userId]
        );
        if (users.length > 0) {
          user = users[0];
        }
      } catch (dbError) {
        console.error('Database error:', dbError);
      }
    }
    
    // Fall back to in-memory
    if (!user) {
      for (const [_, u] of inMemoryUsers) {
        if (u.id === userId) {
          user = u;
          break;
        }
      }
    }
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    res.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        tokens: user.tokens || 100,
        level: user.level || 1,
        experience: user.experience || 0,
        is_premium: user.is_premium || false,
        avatar: user.avatar || '🍕',
        wallet_address: user.wallet_address || null,
        daily_streak: user.daily_streak || 0,
        total_earned: user.total_earned || 0,
        created_at: user.created_at,
        updated_at: user.updated_at
      }
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch profile' });
  }
});

// Catch all for unimplemented endpoints
app.use((req, res) => {
  console.log(`Unhandled request: ${req.method} ${req.path}`);
  res.json({ 
    success: true, 
    data: null,
    message: 'Endpoint not implemented'
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('Attempting to connect to MySQL...');
  getPool().then(pool => {
    if (pool) {
      console.log('MySQL connection established');
    } else {
      console.log('Running with in-memory storage');
    }
  });
});