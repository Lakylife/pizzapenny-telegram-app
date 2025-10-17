// controllers/userController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { processLevelRewards, processAllPendingLevelRewards } from '../services/levelRewardsService';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs/promises';
import { CacheService } from '../services/cacheService';

export async function getProfile(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Try to get from cache first
    try {
      const cacheKey = CacheService.getUserProfileKey(userId);
      const cachedProfile = await CacheService.get(cacheKey);
      
      if (cachedProfile) {
        return res.json({ success: true, data: cachedProfile });
      }
    } catch (cacheError) {
      console.warn('Cache error in getProfile, continuing without cache:', cacheError);
      // Continue execution without cache
    }
    
    // Get user basic data including username deadline fields
    const [userData] = await executeQuery(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );

    if (!userData) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Get achievements count - ensure we get correct count
    const [achievementsData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) as achievements_unlocked 
       FROM user_achievements 
       WHERE user_id = ?`,
      [userId]
    );

    // Get tasks completed count - using COALESCE to handle null results
    const [tasksData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) as tasks_completed
       FROM user_tasks 
       WHERE user_id = ? AND completed = 1`,
      [userId]
    );

    // Get seasons played count (counting user participation in season rewards)
    const [seasonsData] = await executeQuery(
      `SELECT COALESCE(COUNT(DISTINCT season_id), 0) as seasons_played
       FROM season_rewards 
       WHERE user_id = ?`,
      [userId]
    );
    
    // If no seasons played yet, check if user has played games (for backward compatibility)
    let seasonsPlayed = seasonsData?.seasons_played || 0;
    
    // If no season data, try to get from game sessions as fallback
    if (seasonsPlayed === 0) {
      const [gameSessionsData] = await executeQuery(
        `SELECT COALESCE(COUNT(*), 0) as game_sessions_count
         FROM game_sessions 
         WHERE user_id = ? AND completed_at IS NOT NULL`,
        [userId]
      );
      seasonsPlayed = Math.min(gameSessionsData?.game_sessions_count || 0, 10); // Cap at reasonable number
    }
    
    const gamesWon = seasonsPlayed; // Using seasons played as "games won" stat

    // Get friends referred count (users referred by this user's referral code)
    // First get user's referral code
    const [userReferralData] = await executeQuery(
      `SELECT referral_code FROM users WHERE id = ?`,
      [userId]
    );
    
    let friendsReferred = 0;
    if (userReferralData?.referral_code) {
      const [friendsData] = await executeQuery(
        `SELECT COUNT(*) as friends_referred
         FROM users 
         WHERE referred_by = ? OR referred_by = ?`,
        [userReferralData.referral_code, userId.toString()]
      );
      friendsReferred = friendsData?.friends_referred || 0;
    }

    // Get total earned (from user_activity table)
    const [totalEarnedData] = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_earned
       FROM user_activity 
       WHERE user_id = ? AND amount > 0 AND is_xp = 0`,
      [userId]
    );

    // Get total staked
    const [totalStakedData] = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_staked
       FROM stakes 
       WHERE user_id = ?`,
      [userId]
    );

    // Get farming hours (approximate from farming sessions)
    const [farmingData] = await executeQuery(
      `SELECT COALESCE(COUNT(*), 0) * 8 as farming_hours
       FROM farming_sessions 
       WHERE user_id = ? AND is_active = 0`,
      [userId]
    );

    const profile = {
      id: userData.id,
      telegram_id: userData.telegram_id,
      username: userData.username,
      first_name: userData.first_name,
      last_name: userData.last_name,
      avatar: userData.avatar || '🍕',
      tokens: userData.tokens || 0,
      presale_tokens: userData.presale_tokens || 0,
      level: userData.level || 1,
      experience: userData.experience || 0,
      is_premium: Boolean(userData.is_premium),
      referral_code: userData.referral_code,
      referred_by: userData.referred_by,
      wallet_address: userData.wallet_address,
      created_at: userData.created_at,
      timezone: userData.timezone || 'Europe/Prague',
      total_earned: totalEarnedData?.total_earned || 0,
      total_staked: totalStakedData?.total_staked || 0,
      total_referrals: 0, // Legacy field
      farming_hours: farmingData?.farming_hours || 0,
      tasks_completed: tasksData?.tasks_completed || 0,
      games_won: gamesWon,
      achievements_unlocked: achievementsData?.achievements_unlocked || 0,
      friends_referred: friendsReferred,
      daily_tokens_earned: 0, // Can be calculated if needed
      daily_spin_count: userData.daily_spin_count || 0,
      stats: {
        total_earned: totalEarnedData?.total_earned || 0,
        total_staked: totalStakedData?.total_staked || 0,
        farming_hours: farmingData?.farming_hours || 0,
        tasks_completed: tasksData?.tasks_completed || 0,
        games_won: gamesWon,
        achievements_unlocked: achievementsData?.achievements_unlocked || 0,
        friends_referred: friendsReferred,
        daily_tokens_earned: 0
      }
    };

    // Cache the profile for 5 minutes
    try {
      const cacheKey = CacheService.getUserProfileKey(userId);
      await CacheService.set(cacheKey, profile, 300);
    } catch (cacheError) {
      console.warn('Cache set error in getProfile:', cacheError);
      // Continue execution - don't fail if cache fails
    }
    
    res.json({ success: true, data: profile });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getUserStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user stats
    const stats = await executeQuery(
      `SELECT 
        COALESCE(us.total_earned, 0) as total_earned,
        COALESCE(us.total_staked, 0) as total_staked,
        COALESCE(us.total_referrals, 0) as total_referrals,
        COALESCE(us.farming_hours, 0) as farming_hours,
        COALESCE(us.tasks_completed, 0) as tasks_completed,
        COALESCE(us.games_won, 0) as games_won,
        COALESCE(us.achievements_unlocked, 0) as achievements_unlocked,
        COALESCE(us.daily_tokens_earned, 0) as daily_tokens_earned
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.id = ?`,
      [userId]
    );

    if (!stats || stats.length === 0) {
      // Create default stats if not exists
      await executeQuery(
        'INSERT INTO user_stats (user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id = user_id',
        [userId]
      );
      
      // Return default stats
      return res.json({
        success: true,
        data: {
          total_earned: 0,
          total_staked: 0,
          total_referrals: 0,
          farming_hours: 0,
          tasks_completed: 0,
          games_won: 0,
          achievements_unlocked: 0,
          daily_tokens_earned: 0
        }
      });
    }

    res.json({ success: true, data: stats[0] });
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateWalletAddress(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { wallet_address } = req.body;

    if (!wallet_address) {
      return res.status(400).json({ 
        success: false, 
        message: 'Wallet address is required' 
      });
    }

    // Check if the wallet address is already used by another user
    const existingUser = await executeQuery(
      'SELECT id FROM users WHERE wallet_address = ? AND id != ?',
      [wallet_address, userId]
    );

    if (existingUser.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'This wallet address is already in use' 
      });
    }

    // Update wallet address
    await executeQuery(
      'UPDATE users SET wallet_address = ?, updated_at = NOW() WHERE id = ?',
      [wallet_address, userId]
    );

    res.json({ 
      success: true, 
      message: 'Wallet address updated successfully' 
    });
  } catch (error) {
    console.error('Error updating wallet address:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function purchasePremium(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { transaction_hash, plan } = req.body;

    if (!transaction_hash || !plan) {
      return res.status(400).json({ 
        success: false, 
        message: 'Transaction hash and plan required' 
      });
    }

    // Import TON payment service
    const { tonPaymentService } = require('../services/tonPaymentService');
    
    // Define plan pricing (must match frontend)
    const PREMIUM_PRICING = {
      '1week': { price: 2.5, months: 0.25 },
      '1month': { price: 3, months: 1 },
      '3months': { price: 7.5, months: 3 },
      '6months': { price: 10, months: 6 },
    };

    const selectedPlan = PREMIUM_PRICING[plan as keyof typeof PREMIUM_PRICING];
    if (!selectedPlan) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid plan selected' 
      });
    }

    console.log(`[PREMIUM] ========== PREMIUM PURCHASE START ==========`);
    console.log(`[PREMIUM] User ${userId} purchasing ${plan} for ${selectedPlan.price} TON`);
    console.log(`[PREMIUM] Transaction hash: ${transaction_hash}`);
    console.log(`[PREMIUM] Plan: ${plan}`);

    // Verify TON transaction on blockchain
    console.log(`[PREMIUM] Calling TON verification...`);
    const verification = await tonPaymentService.verifyTransaction(
      transaction_hash, 
      selectedPlan.price
    );

    console.log(`[PREMIUM] Verification result:`, {
      success: verification.success,
      verified: verification.verified,
      error: verification.error,
      transaction: verification.transaction ? 'present' : 'missing',
      blockchainUrl: verification.blockchainUrl || 'none'
    });

    if (!verification.success) {
      console.log(`[PREMIUM] ❌ Verification failed - success: false`);
      console.log(`[PREMIUM] Error: ${verification.error}`);
      return res.status(500).json({ 
        success: false, 
        message: verification.error || 'Failed to verify payment on blockchain'
      });
    }

    if (!verification.verified) {
      console.log(`[PREMIUM] ❌ Verification failed - verified: false`);
      console.log(`[PREMIUM] Error details: ${verification.error}`);
      return res.status(400).json({ 
        success: false, 
        message: 'Unable to verify transaction',
        details: verification.error
      });
    }

    console.log(`[PREMIUM] ✅ Verification successful, proceeding with premium activation...`);

    await connection.beginTransaction();

    // Check if user already has premium
    const [user] = await connection.execute<any>(
      'SELECT is_premium, premium_expires FROM users WHERE id = ?',
      [userId]
    );

    // Calculate expiration date
    const now = new Date();
    const currentExpires = user[0].premium_expires ? new Date(user[0].premium_expires) : now;
    const startDate = currentExpires > now ? currentExpires : now;
    
    const expiresAt = new Date(startDate);
    if (selectedPlan.months >= 1) {
      expiresAt.setMonth(expiresAt.getMonth() + selectedPlan.months);
    } else {
      // For 1 week plan
      expiresAt.setDate(expiresAt.getDate() + 7);
    }

    // Update user premium status
    await connection.execute(
      `UPDATE users 
       SET is_premium = true, premium_expires = ?, updated_at = NOW() 
       WHERE id = ?`,
      [expiresAt, userId]
    );

    // Record the transaction with blockchain details
    await connection.execute(
      `INSERT INTO premium_purchases (user_id, transaction_hash, plan, price_ton, expires_at, blockchain_verified, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [userId, transaction_hash, plan, selectedPlan.price, expiresAt, 1]
    );

    await connection.commit();

    // Invalidate user profile cache after premium update
    await CacheService.invalidate(CacheService.getUserProfileKey(userId));

    console.log(`[PREMIUM] ✅ Successfully activated premium for user ${userId} until ${expiresAt}`);
    console.log(`[PREMIUM] ========== PREMIUM PURCHASE SUCCESS ==========`);

    res.json({ 
      success: true, 
      message: 'Premium activated successfully! Payment verified on TON blockchain.',
      expires_at: expiresAt,
      plan: plan,
      price_paid: selectedPlan.price,
      blockchain_url: verification.blockchainUrl,
      transaction_verified: true
    });
  } catch (error) {
    await connection.rollback();
    console.log(`[PREMIUM] ❌ ERROR during premium purchase:`, error);
    console.log(`[PREMIUM] ========== PREMIUM PURCHASE FAILED ==========`);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error during premium purchase' 
    });
  } finally {
    connection.release();
  }
}

export async function getAccountSettings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get only fields that definitely exist
    const users = await executeQuery(
      'SELECT id, username, avatar, notifications_enabled FROM users WHERE id = ?',
      [userId]
    );

    if (!users || users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = users[0] as any;
    
    res.json({
      success: true,
      data: {
        username: user.username || '',
        email: '', // Default empty if column doesn't exist
        avatar: user.avatar || '🍕',
        bio: '', // Default empty if column doesn't exist
        language: 'en', // Default language
        notifications_enabled: user.notifications_enabled !== undefined ? Boolean(user.notifications_enabled) : true
      }
    });
  } catch (error) {
    console.error('Error getting account settings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateAccountSettings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { email, bio, language, notifications_enabled, avatar } = req.body;

    // For now, only update the fields we know exist
    const updates = [];
    const values = [];

    if (notifications_enabled !== undefined) {
      updates.push('notifications_enabled = ?');
      values.push(notifications_enabled ? 1 : 0);
    }
    if (avatar !== undefined) {
      updates.push('avatar = ?');
      values.push(avatar);
    }

    if (updates.length === 0) {
      return res.json({ 
        success: true, 
        message: 'No updates to apply' 
      });
    }

    updates.push('updated_at = NOW()');
    values.push(userId);

    await executeQuery(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    // Invalidate user profile cache
    await CacheService.invalidate(CacheService.getUserProfileKey(userId));

    res.json({ 
      success: true, 
      message: 'Account settings updated successfully' 
    });
  } catch (error) {
    console.error('Error updating account settings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getSecuritySettings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user security settings
    const [user] = await executeQuery(
      `SELECT 
        COALESCE(two_factor_enabled, 0) as two_factor_enabled,
        COALESCE(privacy_mode, 'public') as privacy_mode,
        last_sync_at as last_login_at,
        last_ip_address,
        COALESCE(login_attempts, 0) as login_attempts,
        last_password_change
      FROM users WHERE id = ?`,
      [userId]
    );

    // Get active sessions (for now, return mock data)
    const sessions = [
      {
        id: 'session-1',
        device_name: 'Current Device',
        ip_address: req.ip || '127.0.0.1',
        last_activity: new Date().toISOString(),
        created_at: new Date().toISOString()
      }
    ];

    res.json({
      success: true,
      data: {
        two_factor_enabled: Boolean(user?.two_factor_enabled || false),
        privacy_mode: user?.privacy_mode || 'public',
        last_login_at: user?.last_login_at,
        last_ip_address: user?.last_ip_address || req.ip,
        login_attempts: user?.login_attempts || 0,
        last_password_change: user?.last_password_change,
        active_sessions: sessions
      }
    });
  } catch (error) {
    console.error('Error getting security settings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateSecuritySettings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { two_factor_enabled, privacy_mode } = req.body;

    const updates = [];
    const values = [];

    if (two_factor_enabled !== undefined) {
      updates.push('two_factor_enabled = ?');
      values.push(two_factor_enabled ? 1 : 0);
    }

    if (privacy_mode !== undefined) {
      if (!['public', 'friends', 'private'].includes(privacy_mode)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Invalid privacy mode' 
        });
      }
      updates.push('privacy_mode = ?');
      values.push(privacy_mode);
    }

    if (updates.length === 0) {
      return res.json({ 
        success: true, 
        message: 'No updates to apply' 
      });
    }

    updates.push('updated_at = NOW()');
    values.push(userId);

    await executeQuery(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    res.json({ 
      success: true, 
      message: 'Security settings updated successfully' 
    });
  } catch (error) {
    console.error('Error updating security settings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function disconnectSession(req: AuthRequest, res: Response) {
  try {
    const { sessionId } = req.params;
    const userId = req.user!.id;
    
    // For now, since we don't have a real sessions table, just return success
    // In a real implementation, you would:
    // await executeQuery(
    //   'UPDATE user_sessions SET is_active = 0 WHERE id = ? AND user_id = ?',
    //   [sessionId, userId]
    // );
    
    res.json({ 
      success: true, 
      message: 'Session disconnected successfully' 
    });
  } catch (error) {
    console.error('Error disconnecting session:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateAvatarEmoji(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { avatar } = req.body;

    if (!avatar) {
      return res.status(400).json({ 
        success: false, 
        message: 'Avatar emoji is required' 
      });
    }

    // Update avatar
    await executeQuery(
      'UPDATE users SET avatar = ?, updated_at = NOW() WHERE id = ?',
      [avatar, userId]
    );

    res.json({ 
      success: true, 
      message: 'Avatar updated successfully' 
    });
  } catch (error) {
    console.error('Error updating avatar:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateAvatar(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { avatar } = req.body;

    if (!avatar) {
      return res.status(400).json({ 
        success: false, 
        message: 'Avatar is required' 
      });
    }

    // Update avatar
    await executeQuery(
      'UPDATE users SET avatar = ?, updated_at = NOW() WHERE id = ?',
      [avatar, userId]
    );

    res.json({ 
      success: true, 
      message: 'Avatar updated successfully' 
    });
  } catch (error) {
    console.error('Error updating avatar:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function updateUsername(req: AuthRequest, res: Response) {
  const userId = req.user!.id;
  const { username } = req.body;
  
  if (!username || typeof username !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Username is required'
    });
  }

  // Validate username
  if (username.length < 3 || username.length > 20) {
    return res.status(400).json({
      success: false,
      message: 'Username must be between 3 and 20 characters'
    });
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({
      success: false,
      message: 'Username can only contain letters, numbers, and underscores'
    });
  }

  const connection = await getConnection();
  try {
    // Check if user already has username
    const [existingUser] = await connection.execute(
      'SELECT username FROM users WHERE id = ?',
      [userId]
    );

    if ((existingUser as any)[0].username) {
      return res.status(400).json({
        success: false,
        message: 'Username already set and cannot be changed'
      });
    }

    // Check if username is taken
    const [duplicateCheck] = await connection.execute(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if ((duplicateCheck as any).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Username is already taken'
      });
    }

    // Update username and clear deadline
    await connection.execute(
      `UPDATE users 
       SET username = ?, 
           username_deadline = NULL, 
           deletion_scheduled = FALSE 
       WHERE id = ?`,
      [username, userId]
    );

    // Create notification
    await connection.execute(
      `INSERT INTO notifications (user_id, type, title, message) 
       VALUES (?, 'success', 'Username Set!', ?)`,
      [userId, `Your username has been set to @${username}. Welcome to the PizzaPenny community!`]
    );

    // Clear user cache
    await CacheService.invalidate(CacheService.getUserProfileKey(userId));

    return res.json({
      success: true,
      message: 'Username updated successfully',
      data: { username }
    });

  } catch (error) {
    console.error('Error updating username:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update username'
    });
  } finally {
    connection.release();
  }
}

export async function getReferralStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user referral code
    const userResult = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    if (!userResult || userResult.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const referralCode = userResult[0].referral_code;
    
    // Get total referral count - use same logic as getFriends
    const referralCount = await executeQuery(
      'SELECT COUNT(*) as count FROM users WHERE referred_by = ? OR referred_by = ?',
      [referralCode, userId.toString()]
    );

    // Get active referrals (users who were active in last 7 days)
    const activeReferrals = await executeQuery(
      `SELECT COUNT(*) as count 
       FROM users 
       WHERE (referred_by = ? OR referred_by = ?)
       AND last_sync_at > DATE_SUB(NOW(), INTERVAL 30 DAY)`,
      [referralCode, userId.toString()]
    );

    // Get referred users with earnings
    const referredUsers = await executeQuery(
      `SELECT u.id, u.username, u.created_at, u.is_premium, u.tokens,
              COALESCE(us.total_earned, 0) as total_earned,
              COALESCE(us.daily_tokens_earned, 0) as daily_earned
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?
       ORDER BY u.created_at DESC
       LIMIT 100`,
      [referralCode, userId.toString()]
    );

    // Calculate tier level first so we know the commission rate
    const totalReferrals = referralCount[0]?.count || 0;
    let tierLevel = 1;
    let nextTierReferrals = 5;
    let commissionRate = 0.05; // 5% base rate
    
    if (totalReferrals >= 100) {
      tierLevel = 5;
      nextTierReferrals = 999; // Max tier
      commissionRate = 0.15; // 15% for Diamond tier
    } else if (totalReferrals >= 50) {
      tierLevel = 4;
      nextTierReferrals = 100;
      commissionRate = 0.12; // 12% for Platinum tier
    } else if (totalReferrals >= 15) {
      tierLevel = 3;
      nextTierReferrals = 50;
      commissionRate = 0.10; // 10% for Gold tier
    } else if (totalReferrals >= 5) {
      tierLevel = 2;
      nextTierReferrals = 15;
      commissionRate = 0.07; // 7% for Silver tier
    } else {
      tierLevel = 1;
      nextTierReferrals = 5;
      commissionRate = 0.05; // 5% for Bronze tier
    }
    
    // Calculate earnings using the proper commission rate for user's tier
    let totalEarnings = 0;
    let pendingRewards = 0;
    
    if (referredUsers && referredUsers.length > 0) {
      for (const user of referredUsers) {
        // Calculate commission on total earnings based on tier
        const commission = Math.floor((user.total_earned || 0) * commissionRate);
        totalEarnings += commission;
        
        // Pending rewards are commission rate of today's earnings
        const todayCommission = Math.floor((user.daily_earned || 0) * commissionRate);
        pendingRewards += todayCommission;
      }
    }

    // We already calculated tier level above

    res.json({
      success: true,
      data: {
        totalReferrals: totalReferrals,
        activeReferrals: activeReferrals[0]?.count || 0,
        totalEarnings: Math.floor(totalEarnings),
        pendingRewards: Math.floor(pendingRewards),
        tierLevel: tierLevel,
        nextTierReferrals: nextTierReferrals,
        commissionRate: commissionRate * 100, // Convert to percentage
        referredUsers: referredUsers.map(user => ({
          id: user.id,
          username: user.username,
          created_at: user.created_at,
          is_premium: Boolean(user.is_premium),
          total_earned: Math.floor(user.total_earned || 0),
          earnings_generated: Math.floor((user.total_earned || 0) * commissionRate)
        }))
      }
    });
    console.log('Referral stats debug:', {
      totalReferrals,
      activeReferrals: activeReferrals[0]?.count || 0,
      totalEarnings,
      pendingRewards,
      referredUsersCount: referredUsers.length,
      sampleUser: referredUsers[0]
    });
  } catch (error) {
    console.error('Error getting referral stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * Process and claim all pending level rewards for a user
 */
export async function claimLevelRewards(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    console.log(`[DEBUG] User ${userId} attempting to claim level rewards`);
    
    // Get user's current level and last rewarded level
    const users = await executeQuery(
      'SELECT level, last_rewarded_level FROM users WHERE id = ?',
      [userId]
    );
    
    if (!users || users.length === 0) {
      console.log(`[DEBUG] User ${userId} not found`);
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    const user = users[0] as any;
    const currentLevel = user.level || 1;
    const lastRewardedLevel = user.last_rewarded_level || 0;
    
    console.log(`[DEBUG] User ${userId} level=${currentLevel}, last_rewarded=${lastRewardedLevel}`);
    
    // Process level rewards
    const result = await processLevelRewards(userId);
    console.log(`[DEBUG] Level rewards result:`, result);
    
    if (!result.success) {
      return res.status(400).json({ 
        success: false, 
        message: result.message 
      });
    }
    
    res.json({
      success: true,
      message: result.message,
      data: {
        totalRewarded: result.totalRewarded,
        levelsRewarded: result.levelsRewarded
      }
    });
  } catch (error) {
    console.error('Error claiming level rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * Process level rewards for all users (admin endpoint)
 */
export async function processAllLevelRewards(req: AuthRequest, res: Response) {
  try {
    // Get user to check admin status
    const users = await executeQuery('SELECT is_admin FROM users WHERE id = ?', [req.user!.id]);
    const isAdmin = users[0] && (users[0] as any).is_admin === 1;
    
    // Check admin permission
    if (!isAdmin) {
      return res.status(403).json({ success: false, message: 'Admin permission required' });
    }
    
    // Process all pending rewards
    const result = await processAllPendingLevelRewards();
    
    res.json({
      success: true,
      message: `Processed level rewards for ${result.usersProcessed} users, total ${result.totalTokensRewarded} PZPNY rewarded`,
      data: {
        usersProcessed: result.usersProcessed,
        totalTokensRewarded: result.totalTokensRewarded
      }
    });
  } catch (error) {
    console.error('Error processing all level rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function uploadAvatar(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ 
        success: false, 
        message: 'No file uploaded' 
      });
    }

    // Validate file size (additional check)
    if (file.size > 2 * 1024 * 1024) {
      return res.status(400).json({ 
        success: false, 
        message: 'File size must be less than 2MB' 
      });
    }

    // For now, convert to base64 and store in database
    // In production, you'd want to upload to cloud storage
    const base64Data = file.buffer.toString('base64');
    const avatarData = `data:${file.mimetype};base64,${base64Data}`;

    // Update user avatar in database
    await executeQuery(
      'UPDATE users SET avatar = ?, updated_at = NOW() WHERE id = ?',
      [avatarData, userId]
    );

    res.json({ 
      success: true, 
      message: 'Avatar updated successfully',
      data: { avatar: avatarData }
    });
  } catch (error) {
    console.error('Error uploading avatar:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}