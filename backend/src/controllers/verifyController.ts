// controllers/verifyController.ts
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getConnection } from '../config/database';
import { verifyTelegramWebAppData, parseTelegramInitData } from '../utils/telegramAuth';
import { logAuth, logError } from '../utils/logger';
import { ResultSetHeader } from 'mysql2';

export async function verify(req: Request, res: Response): Promise<Response> {
  const connection = await getConnection();
  const ip = req.ip || (req.headers['x-forwarded-for'] as string) || 'unknown';
  const userAgent = (req.headers['user-agent'] as string) || 'unknown';
  
  try {
    const { initData, referralCode } = req.body;
    
    if (!initData) {
      logAuth({
        timestamp: new Date().toISOString(),
        ip,
        userAgent,
        success: false,
        message: 'No initData provided',
        error: 'Missing initData'
      });
      
      return res.status(400).json({ 
        success: false, 
        message: 'No initData provided' 
      });
    }
    
    // Verify Telegram data
    const isValid = verifyTelegramWebAppData(initData);
    
    if (!isValid) {
      logAuth({
        timestamp: new Date().toISOString(),
        ip,
        userAgent,
        initData,
        success: false,
        message: 'Invalid Telegram data',
        error: 'Verification failed'
      });
      
      return res.status(403).json({ 
        success: false, 
        message: 'Invalid Telegram data' 
      });
    }
    
    // Parse user data
    const telegramUser = parseTelegramInitData(initData);
    
    if (!telegramUser) {
      logAuth({
        timestamp: new Date().toISOString(),
        ip,
        userAgent,
        initData,
        success: false,
        message: 'Could not parse user data',
        error: 'Parse failed'
      });
      
      return res.status(400).json({ 
        success: false, 
        message: 'Could not parse user data' 
      });
    }
    
    await connection.beginTransaction();
    
    // Check if user exists
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE telegram_id = ?',
      [telegramUser.id.toString()]
    );
    
    let userId: number;
    let isNewUser = false;
    
    // Generate unique referral code
    const generateReferralCode = async () => {
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      let code = '';
      for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      
      // Check uniqueness
      const [existing] = await connection.execute(
        'SELECT id FROM users WHERE referral_code = ?',
        [code]
      );
      
      if ((existing as any).length > 0) {
        return generateReferralCode(); // Recursively try again
      }
      
      return code;
    };
    
    if ((users as any).length === 0) {
      isNewUser = true;
      
      // Check referral code if provided
      let referrerId: number | null = null;
      if (referralCode) {
        const [referrers] = await connection.execute(
          'SELECT id FROM users WHERE referral_code = ?',
          [referralCode]
        );
        
        if ((referrers as any).length > 0) {
          referrerId = (referrers as any)[0].id;
        }
      }
      
      const referral_code = await generateReferralCode();
      
      // Create new user with consistent default values
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (telegram_id, username, first_name, last_name, referral_code, referred_by, tokens, level, experience) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          telegramUser.id.toString(),
          telegramUser.username || '',
          telegramUser.first_name || '',
          telegramUser.last_name || '',
          referral_code,
          referrerId,
          127148, // Consistent with current DB
          15,     // Consistent with current DB
          3420    // Consistent with current DB
        ]
      );
      
      userId = result.insertId;
      
      // Create user stats
      await connection.execute(
        'INSERT INTO user_stats (user_id) VALUES (?)',
        [userId]
      );
      
      // Create farming session
      await connection.execute(
        'INSERT INTO farming_sessions (user_id) VALUES (?)',
        [userId]
      );
      
      // Add sign-up bonus
      await connection.execute(
        'UPDATE users SET tokens = tokens + 100 WHERE id = ?',
        [userId]
      );
      
      // Add referral bonus if applicable
      if (referrerId) {
        await connection.execute(
          'UPDATE users SET tokens = tokens + 50 WHERE id = ?',
          [referrerId]
        );
      }
    } else {
      userId = (users as any)[0].id;
      
      // Update user info - neupravujeme username, pouze first_name a last_name
      await connection.execute(
        'UPDATE users SET first_name = ?, last_name = ?, last_sync_at = NOW() WHERE id = ?',
        [
          telegramUser.first_name || '',
          telegramUser.last_name || '',
          userId
        ]
      );
    }
    
    await connection.commit();
    
    // Get updated user data
    const [userData] = await connection.execute(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );
    
    const user = (userData as any)[0];
    
    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, telegram_id: user.telegram_id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '30d' }
    );
    
    logAuth({
      timestamp: new Date().toISOString(),
      ip,
      userAgent,
      telegramId: user.telegram_id,
      username: user.username,
      initData: initData.substring(0, 50) + '...',
      success: true,
      message: isNewUser ? 'New user created' : 'User logged in'
    });
    
    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        first_name: user.first_name,
        last_name: user.last_name,
        is_premium: user.is_premium || false,
        tokens: user.tokens,
        level: user.level,
        experience: user.experience,
        avatar: user.avatar,
        created_at: user.created_at,
        isNewUser
      }
    });
    
  } catch (error) {
    await connection.rollback();
    logError(error, 'verify controller');
    logAuth({
      timestamp: new Date().toISOString(),
      ip,
      userAgent,
      success: false,
      message: 'Server error during verification',
      error: error instanceof Error ? error.message : String(error)
    });
    
    return res.status(500).json({ 
      success: false, 
      message: 'Server error during verification' 
    });
  } finally {
    connection.release();
  }
}