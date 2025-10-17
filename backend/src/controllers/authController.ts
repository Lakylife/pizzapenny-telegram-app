import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getConnection } from '../config/database';
import { verifyTelegramWebAppData } from '../utils/telegramAuth';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import Joi from 'joi';
import UserLogger from '../utils/userLogger';

interface LoginRequest extends Request {
  body: {
    telegram_id: string;
    username: string;
    first_name?: string;
    last_name?: string;
    referral_code?: string;
    init_data?: string;
    timezone?: string;
  };
}

interface UserRow extends RowDataPacket {
  id: number;
  telegram_id: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar: string;
  is_premium: boolean;
  tokens: number;
  presale_tokens: number;
  level: number;
  experience: number;
  referral_code: string;
  referred_by: number | null;
  created_at: Date;
  updated_at: Date;
  last_sync_at: Date;
  timezone: string;
}

export async function login(req: LoginRequest, res: Response): Promise<Response> {
  const connection = await getConnection();

  try {
    const userId = req.body.telegram_id;
    UserLogger.auth('LOGIN_ATTEMPT', { 
      telegram_id: userId,
      username: req.body.username,
      userAgent: req.get('User-Agent')
    }, userId, req);

    const userAgent = req.get('User-Agent') || '';
    if (userAgent.includes('curl') || userAgent === '') {
      UserLogger.auth('LOGIN_BLOCKED_SUSPICIOUS', {
        reason: 'Invalid user agent',
        userAgent,
        ip: req.ip
      }, userId, req);
      
      return res.status(403).json({
        success: false,
        message: 'Invalid client. Use a valid client instead of curl.',
      });
    }

    // Logování surového těla požadavku
    UserLogger.auth('LOGIN_REQUEST_BODY', req.body, userId, req);

    // Validace schématu s Joi
    const schema = Joi.object({
      telegram_id: Joi.string().required().messages({
        'string.empty': 'Telegram ID is required',
        'any.required': 'Telegram ID is required',
      }),
      username: Joi.string().required().messages({
        'string.empty': 'Username is required',
        'any.required': 'Username is required',
      }),
      first_name: Joi.string().allow('').optional(),
      last_name: Joi.string().allow('').optional(),
      referral_code: Joi.string().allow(null).optional(),
      init_data: Joi.string().allow(null).optional(),
      timezone: Joi.string().optional(),
      _t: Joi.number().optional(), // Cache busting timestamp from frontend
    });

    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const missingFields = error.details.map(detail => detail.context?.key).filter(Boolean);
      console.error('Validation error in login request:', {
        ip: req.ip,
        userAgent,
        body: req.body,
        missingFields,
        error: error.details,
        timestamp: new Date().toISOString(),
      });
      return res.status(400).json({
        success: false,
        message: `Invalid request data. Missing or invalid fields: ${missingFields.join(', ')}`,
        error: process.env.NODE_ENV === 'development' ? error.details : undefined,
      });
    }

    let { telegram_id, username, first_name, last_name, referral_code, init_data, timezone } = req.body;

    console.log('Received login request:', {
      telegram_id,
      username,
      referral_code,
      hasInitData: !!init_data,
      ip: req.ip,
      userAgent,
      timestamp: new Date().toISOString(),
    });

    // Security: DEBUG - Log environment and skip all checks
    console.log('DEBUG: NODE_ENV =', process.env.NODE_ENV);
    console.log('DEBUG: init_data present =', !!init_data);
    console.log('DEBUG: Skipping all Telegram checks for debugging');
    
    if (false) { // Completely disabled
      if (!init_data) {
        console.error('Missing Telegram init data in production');
        return res.status(400).json({
          success: false,
          message: 'Telegram authentication required',
        });
      }

      if (!verifyTelegramWebAppData(init_data)) {
        console.error('Invalid Telegram authentication data');
        return res.status(403).json({
          success: false,
          message: 'Invalid Telegram authentication',
        });
      }
    } else {
      // In development, warn but allow login without Telegram verification
      if (!init_data) {
        console.warn('Missing Telegram init data in development mode');
      } else if (!verifyTelegramWebAppData(init_data)) {
        console.warn('Invalid Telegram init data in development mode');
      }
    }

    // Zkontrolujeme, zda uživatel existuje (pomocí telegram_id)
    let [users] = await connection.execute<UserRow[]>(
      'SELECT * FROM users WHERE telegram_id = ?',
      [telegram_id]
    );
    console.log('Existing users found:', users.length);

    let existingUser = users[0];
    let dbUserId = existingUser?.id;

    // Transakce pro vytvoření nebo aktualizaci uživatele
    await connection.beginTransaction();
    console.log('Database transaction started');

    if (!existingUser) {
      console.log('Creating new user');

      // Kontrola, zda už uživatel existuje s daným username
      const [existingUsersByUsername] = await connection.execute<UserRow[]>(
        'SELECT id FROM users WHERE username = ?',
        [username]
      );

      if (existingUsersByUsername.length > 0) {
        console.log('Username already exists, appending telegram_id');
        username = `${username}_${telegram_id}`;
      }

      // Generování unikátního referral kódu
      let referralCodeGenerated = false;
      let generatedReferralCode = '';
      let attempts = 0;
      const maxAttempts = 10;

      while (!referralCodeGenerated && attempts < maxAttempts) {
        generatedReferralCode = Math.random().toString(36).substring(2, 8).toLowerCase();
        const [existing] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE referral_code = ?',
          [generatedReferralCode]
        );

        if (existing.length === 0) {
          referralCodeGenerated = true;
          console.log('Generated unique referral code:', generatedReferralCode);
        }
        attempts++;
      }

      if (!referralCodeGenerated) {
        generatedReferralCode = `${telegram_id.substring(0, 6)}`.toLowerCase();
        console.log('Using fallback referral code:', generatedReferralCode);
      }

      // Kontrola referral kódu
      let referredBy = null;
      if (referral_code) {
        const [referrers] = await connection.execute<UserRow[]>(
          'SELECT id, referral_code FROM users WHERE referral_code = ?',
          [referral_code]
        );
        if (referrers.length > 0) {
          // Store referral_code instead of ID for consistency
          referredBy = referrers[0].referral_code;
          console.log('Found referrer with code:', referredBy, 'ID:', referrers[0].id);
        } else {
          console.log('No referrer found with code:', referral_code);
        }
      }

      // Vytvoření nového uživatele
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (
          telegram_id, username, first_name, last_name, avatar, 
          tokens, presale_tokens, level, experience, referral_code, referred_by, timezone
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          telegram_id,
          username,
          first_name || '',
          last_name || '',
          '🧑‍🦲',
          100,
          0,
          1,
          0,
          generatedReferralCode,
          referredBy,
          timezone || 'Europe/Prague'
        ]
      );

      dbUserId = result.insertId;
      console.log('New user created with ID:', dbUserId);

      // Vytvoření farming session
      await connection.execute(
        'INSERT INTO farming_sessions (user_id) VALUES (?)',
        [dbUserId]
      );
      console.log('Farming session created for user:', dbUserId);

      // Vytvoření uživatelských statistik
      await connection.execute(
        'INSERT INTO user_stats (user_id) VALUES (?)',
        [dbUserId]
      );
      console.log('User stats created for user:', dbUserId);

      // Import the processReferralReward function
      const { processReferralReward } = await import('../services/referralRewardService.js');

      // Přidání bonusu za registraci
      if (referredBy) {
        // Find referrer ID from referral code for bonus processing
        const [referrerData] = await connection.execute<UserRow[]>(
          'SELECT id FROM users WHERE referral_code = ?',
          [referredBy]
        );
        if (referrerData.length > 0) {
          await processReferralReward(referrerData[0].id, dbUserId);
          console.log('Referral bonus processed for referrer:', referrerData[0].id);
        }
      }
    } else {
      console.log('Updating existing user');
      await connection.execute(
        `UPDATE users SET 
          username = ?,
          first_name = ?, 
          last_name = ?, 
          timezone = ?,
          last_sync_at = NOW() 
        WHERE id = ?`,
        [username, first_name || '', last_name || '', timezone || existingUser.timezone || 'Europe/Prague', dbUserId]
      );
      console.log('User data updated for ID:', dbUserId, 'with username:', username);
    }

    await connection.commit();
    console.log('Database transaction committed');

    // Načtení aktualizovaných uživatelských dat
    const [userData] = await connection.execute<UserRow[]>(
      'SELECT * FROM users WHERE id = ?',
      [dbUserId]
    );
    console.log('Fetched user data:', userData);
    console.log('User referral_code:', userData[0]?.referral_code);
    console.log('User tokens:', userData[0]?.tokens);

    let finalUser = userData[0];

    if (!finalUser) {
      console.error('User not found after creation/update');
      throw new Error('User not found after creation/update');
    }

    // Process level rewards automatically for existing users
    if (existingUser) {
      try {
        const { processLevelRewards } = require('../services/levelRewardsService');
        const rewardResult = await processLevelRewards(finalUser.id);

        if (rewardResult.success && rewardResult.totalRewarded) {
          console.log(`Processed level rewards during login: ${rewardResult.totalRewarded} tokens for levels ${rewardResult.levelsRewarded?.join(', ')}`);

          const [updatedUserData] = await connection.execute<UserRow[]>(
            'SELECT * FROM users WHERE id = ?',
            [finalUser.id]
          );
          if (updatedUserData.length > 0) {
            finalUser = updatedUserData[0];
          }
        }
      } catch (rewardError) {
        console.error('Error processing level rewards during login:', rewardError);
      }
    }

    // Generování JWT
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      return res.status(500).json({
        success: false,
        message: 'Server configuration error',
      });
    }

    const token = jwt.sign(
      { userId: finalUser.id, telegram_id: finalUser.telegram_id },
      jwtSecret,
      { expiresIn: '30d' }
    );
    console.log('JWT generated for user:', finalUser.id);

    // Odpověď
    const responseData = {
      success: true,
      token,
      user: {
        id: finalUser.id,
        telegram_id: finalUser.telegram_id,
        username: finalUser.username,
        first_name: finalUser.first_name || '',
        last_name: finalUser.last_name || '',
        avatar: finalUser.avatar || '🧑‍🦲',
        tokens: Number(finalUser.tokens) || 0,
        presale_tokens: Number(finalUser.presale_tokens) || 0,
        level: Number(finalUser.level) || 1,
        experience: Number(finalUser.experience) || 0,
        is_premium: Boolean(finalUser.is_premium),
        referral_code: finalUser.referral_code,
        referred_by: finalUser.referred_by,
        created_at: finalUser.created_at,
        updated_at: finalUser.updated_at,
        last_sync_at: finalUser.last_sync_at,
      },
    };

    return res.json(responseData);
  } catch (error) {
    await connection.rollback();
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined,
    });
  } finally {
    connection.release();
  }
}

export async function logout(req: Request, res: Response): Promise<Response> {
  return res.json({
    success: true,
    message: 'Logged out successfully',
  });
}

export async function verify(req: Request, res: Response): Promise<Response> {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
      });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      return res.status(500).json({
        success: false,
        message: 'Server configuration error',
      });
    }

    const decoded = jwt.verify(token, jwtSecret) as any;

    const connection = await getConnection();

    try {
      const [users] = await connection.execute<UserRow[]>(
        'SELECT * FROM users WHERE id = ? AND telegram_id = ?',
        [decoded.userId, decoded.telegram_id]
      );

      if (users.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'User not found or mismatch',
        });
      }

      let user = users[0];

      try {
        const { processLevelRewards } = require('../services/levelRewardsService');
        const rewardResult = await processLevelRewards(user.id);

        if (rewardResult.success && rewardResult.totalRewarded) {
          console.log(`Processed level rewards during verification: ${rewardResult.totalRewarded} tokens for levels ${rewardResult.levelsRewarded?.join(', ')}`);

          const [updatedUserData] = await connection.execute<UserRow[]>(
            'SELECT * FROM users WHERE id = ?',
            [user.id]
          );
          if (updatedUserData.length > 0) {
            user = updatedUserData[0];
          }
        }
      } catch (rewardError) {
        console.error('Error processing level rewards during verification:', rewardError);
      }

      return res.json({
        success: true,
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          avatar: user.avatar || '🧑‍🦲',
          tokens: Number(user.tokens) || 0,
          presale_tokens: Number(user.presale_tokens) || 0,
          level: Number(user.level) || 1,
          experience: Number(user.experience) || 0,
          is_premium: Boolean(user.is_premium),
          referral_code: user.referral_code,
          referred_by: user.referred_by,
          created_at: user.created_at,
          updated_at: user.updated_at,
        },
      });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Verify error:', error);
    return res.status(403).json({
      success: false,
      message: 'Invalid token',
    });
  }
}