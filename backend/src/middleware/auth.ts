// middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { executeQuery } from '../config/database';
import { verifyTelegramWebAppData as verifyTelegramData } from '../utils/telegramAuth';

// Define AuthRequest with required user property
export interface AuthRequest extends Request {
  user: {
    id: number;
    telegram_id: string;
    username: string;
    first_name?: string;
    last_name?: string;
    avatar?: string;
    is_premium?: boolean;
  };
}

export async function authenticateToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Enhanced debug logging for Pizza game
  if (req.path.includes('/pizza')) {
    console.log('🔑 [AUTH] Pizza request received:', req.method, req.path);
    console.log('🔑 [AUTH] Headers:', req.headers['authorization'] ? 'Token present' : 'No token');
  }
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    if (req.path.includes('/pizza')) {
      console.log('🔑 [AUTH] Pizza request FAILED: No token provided');
    }
    res.status(401).json({ success: false, message: 'Access token required' });
    return;
  }

  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      res.status(500).json({ success: false, message: 'Server configuration error' });
      return;
    }
    
    const decoded = jwt.verify(token, jwtSecret) as {
      userId: number;
      telegram_id: string;
      username: string;
      [key: string]: any;
    };

    // Verify user exists in database and telegram_id matches
    const users = await executeQuery(
      'SELECT id, telegram_id, username, first_name, last_name, avatar, is_premium FROM users WHERE id = ? AND telegram_id = ?',
      [decoded.userId, decoded.telegram_id]
    );

    if (users.length === 0) {
      // Don't log every auth mismatch - this clutters error logs and most are from bots/crawlers
      // Only log if debug mode is enabled
      if (process.env.NODE_ENV === 'development') {
        console.debug(`Auth mismatch - User ID: ${decoded.userId}, Telegram ID: ${decoded.telegram_id} not found or mismatch`);
      }
      res.status(403).json({ success: false, message: 'Authentication failed - user mismatch' });
      return;
    }

    const user = users[0] as {
      id: number;
      telegram_id: string;
      username: string;
      first_name?: string;
      last_name?: string;
      avatar?: string;
      is_premium?: boolean;
    };

    // Extra validation to ensure telegram_id matches
    if (user.telegram_id !== decoded.telegram_id) {
      // Only log in development environment
      if (process.env.NODE_ENV === 'development') {
        console.debug(`Telegram ID mismatch - Token: ${decoded.telegram_id}, DB: ${user.telegram_id}`);
      }
      res.status(403).json({ success: false, message: 'Authentication failed - telegram id mismatch' });
      return;
    }

    req.user = user;
    
    // Success logging for Pizza requests
    if (req.path.includes('/pizza')) {
      console.log('🔑 [AUTH] Pizza request SUCCESS - User authenticated:', user.id);
    }
    
    next();
  } catch (error) {
    // Enhanced logging for Pizza game debugging
    if (req.path.includes('/pizza')) {
      console.log('🔑 [AUTH] Pizza request FAILED - Token verification error:', error);
      console.log('🔑 [AUTH] Token preview:', token?.substring(0, 20) + '...');
    }
    
    // Only log detailed token errors in development environment
    if (process.env.NODE_ENV === 'development') {
      console.debug('Token verification error:', error);
    }
    res.status(403).json({ success: false, message: 'Invalid token' });
  }
}

export function verifyToken(token: string): any {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      return null;
    }
    return jwt.verify(token, jwtSecret);
  } catch (error) {
    return null;
  }
}

export function verifyTelegramWebAppData(initData: string): boolean {
  if (!initData) return false;
  return verifyTelegramData(initData);
}