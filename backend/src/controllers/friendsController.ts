// controllers/friendsController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { recordUserActivity } from '../services/activityService';
import { notificationService } from '../services/notificationService';
import { calculateReferralTier, TierInfo } from '../utils/referralTiers';


export async function getFriends(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    console.log('Getting friends for user ID:', userId);
    
    const debugQuery = await executeQuery(
      `SELECT 
        (SELECT COUNT(*) FROM users WHERE referred_by = ?) as by_user_id,
        (SELECT COUNT(*) FROM users WHERE referred_by = (SELECT referral_code FROM users WHERE id = ?)) as by_referral_code,
        (SELECT referral_code FROM users WHERE id = ?) as user_referral_code`,
      [userId, userId, userId]
    );
    console.log('Debug stats:', debugQuery[0]);
    
    const users = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    console.log('User query result:', users);
    
    if (!users || users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const user = users[0];
    console.log('User referral code:', user.referral_code);
    
    const friends = await executeQuery(
      `SELECT u.id, u.telegram_id, u.username, u.avatar, u.tokens, u.level,
              u.is_premium, u.created_at, u.referral_code, u.last_sync_at,
              COALESCE(us.daily_tokens_earned, 0) as daily_earnings,
              COALESCE(us.total_earned, 0) as total_earned,
              COALESCE(us.daily_tokens_earned, 0) as earnings_generated,
              COALESCE(us.daily_tokens_earned, 0) as pending_claim_amount,
              CASE 
                WHEN u.last_sync_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE) THEN 'online'
                WHEN u.last_sync_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 'active'
                ELSE 'inactive'
              END as status,
              CASE 
                WHEN u.last_sync_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1
                ELSE 0
              END as is_active,
              (SELECT COUNT(*) FROM users WHERE referred_by = u.referral_code OR referred_by = u.id) as referred_count
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?
       ORDER BY (SELECT COUNT(*) FROM users WHERE referred_by = u.referral_code OR referred_by = u.id) DESC, u.tokens DESC`,
      [user.referral_code, userId.toString()]
    );
    
    console.log('Found', friends.length, 'friends for referral code:', user.referral_code);

    res.json(friends);
  } catch (error) {
    console.error('Error getting friends:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getReferralEarnings(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const users = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    const user = users[0];
    
    const earnings = await executeQuery(
      `SELECT SUM(us.daily_tokens_earned * 0.1) as total_earnings
       FROM users u
       JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?`,
      [user.referral_code, userId.toString()]
    );

    res.json({
      success: true,
      data: {
        total_earnings: earnings[0]?.total_earnings || 0
      }
    });
  } catch (error) {
    console.error('Error getting referral earnings:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function sendInvite(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { platform } = req.body;

    const users = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );

    const referralCode = (users as any)[0].referral_code;
    const inviteLink = `https://t.me/LakylifeBot?start=${referralCode}`;

    let shareLink = '';
    switch(platform) {
      case 'telegram':
        shareLink = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent('Join PizzaPenny and earn $PZPNY tokens!')}`;
        break;
      case 'twitter':
        shareLink = `https://twitter.com/intent/tweet?text=${encodeURIComponent('Join PizzaPenny and earn $PZPNY tokens!')}&url=${encodeURIComponent(inviteLink)}`;
        break;
      case 'whatsapp':
        shareLink = `https://wa.me/?text=${encodeURIComponent(`Join PizzaPenny and earn $PZPNY tokens! ${inviteLink}`)}`;
        break;
      default:
        shareLink = inviteLink;
    }

    res.json({
      success: true,
      data: {
        invite_link: inviteLink,
        share_link: shareLink,
        referral_code: referralCode
      }
    });
  } catch (error) {
    console.error('Error sending invite:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getReferrals(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const users = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    const user = users[0];
    
    const referrals = await executeQuery(
      `SELECT u.id, u.telegram_id, u.username, u.avatar, u.tokens, u.level,
              u.created_at as joined_at,
              us.total_earned,
              us.daily_tokens_earned,
              (us.daily_tokens_earned * 0.1) as referral_earnings
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?
       ORDER BY u.created_at DESC`,
      [user.referral_code, userId.toString()]
    );

    const summary = await executeQuery(
      `SELECT COUNT(*) as total_referrals,
              SUM(us.daily_tokens_earned * 0.1) as total_earnings
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?`,
      [user.referral_code, userId.toString()]
    );

    res.json({
      success: true,
      data: {
        referrals,
        summary: {
          total_referrals: summary[0].total_referrals,
          total_earnings: summary[0].total_earnings || 0
        }
      }
    });
  } catch (error) {
    console.error('Error getting referrals:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function claimReferralRewards(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { claimAll } = req.body;
    const today = new Date().toISOString().split('T')[0];

    await connection.beginTransaction();

    const [userLock] = await connection.execute(
      'SELECT id FROM users WHERE id = ? FOR UPDATE',
      [userId]
    );

    const userResult = await connection.execute(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    if (!userResult[0][0]) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const user = userResult[0][0];

    // Get the last claim time to calculate rewards since last claim (same logic as stats)
    const [lastClaimQuery] = await connection.execute(
      'SELECT MAX(created_at) as last_claim_time FROM referral_reward_claims WHERE user_id = ?',
      [userId]
    );
    
    const lastClaimTime = lastClaimQuery[0]?.last_claim_time || '1970-01-01 00:00:00';

    const referralCode = userResult[0][0].referral_code;
    let claimableRewards = 0;
    let referralCount = 0;

    // Get user data for tier-based commission calculation
    const userData = await connection.execute(
      'SELECT level, experience, is_premium FROM users WHERE id = ?',
      [userId]
    );
    const userLevel = userData[0][0]?.level || 1;
    const userXP = userData[0][0]?.experience || 0;
    const isPremium = userData[0][0]?.is_premium || false;

    // Get referral count first
    const referralCountQuery = await connection.execute(
      'SELECT COUNT(DISTINCT u.id) as referral_count FROM users u WHERE u.referred_by = ? OR u.referred_by = ?',
      [referralCode, userId.toString()]
    );
    referralCount = referralCountQuery[0][0].referral_count || 0;

    // Calculate tier-based commission rate
    const tierInfo = calculateReferralTier(referralCount, userLevel, userXP, isPremium);
    const commissionRate = tierInfo.commissionRate / 100;

    // Calculate total historical earnings from ALL referrals (same logic as stats)
    const totalHistoricalEarnings = await connection.execute(
      `SELECT 
        SUM(COALESCE(us.total_earned, 0)) as total_historical_earnings
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?`,
      [referralCode, userId.toString()]
    );
    
    // Calculate total already claimed
    const totalClaimed = await connection.execute(
      'SELECT COALESCE(SUM(amount), 0) as total_claimed FROM referral_reward_claims WHERE user_id = ?',
      [userId]
    );
    
    // Calculate what they should have earned vs what they got
    const shouldHaveEarned = Math.floor((totalHistoricalEarnings[0][0].total_historical_earnings || 0) * commissionRate);
    const alreadyClaimed = totalClaimed[0][0].total_claimed || 0;
    
    // Claimable rewards = missing historical rewards (if positive)
    claimableRewards = Math.max(0, shouldHaveEarned - alreadyClaimed);

    console.log(`[CLAIM DEBUG] User ${userId}:`, {
      referralCode: referralCode,
      totalHistoricalEarnings: totalHistoricalEarnings[0][0].total_historical_earnings || 0,
      shouldHaveEarned: shouldHaveEarned,
      alreadyClaimed: alreadyClaimed,
      commissionRate: tierInfo.commissionRate,
      claimableRewards: claimableRewards
    });

    // Check if there are any rewards to claim
    if (claimableRewards <= 0) {
      await connection.rollback();
      return res.json({
        success: true,
        data: {
          tokens_claimed: 0,
          referral_count: referralCount,
          claimed_all: false,
          no_rewards_available: true
        }
      });
    }

    // First ensure required columns exist BEFORE using them
    try {
      await connection.execute(
        `ALTER TABLE user_stats 
         ADD COLUMN total_claimed_from_referral BIGINT DEFAULT 0 AFTER daily_tokens_earned`
      );
    } catch (error) {
      // Column might already exist, ignore error
    }
    
    try {
      await connection.execute(
        `ALTER TABLE user_stats 
         ADD COLUMN last_referral_claim_date DATE NULL AFTER total_claimed_from_referral`
      );
    } catch (error) {
      // Column might already exist, ignore error
    }

    await connection.execute(
      `INSERT INTO referral_reward_claims (user_id, amount, claim_date, is_full_claim) 
       VALUES (?, ?, ?, ?)`,
      [userId, claimableRewards, today, claimAll ? 1 : 0]
    );

    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [claimableRewards, userId]
    );

    await connection.execute(
      'UPDATE user_stats SET total_earned = total_earned + ?, last_referral_claim_date = ? WHERE user_id = ?',
      [claimableRewards, today, userId]
    );

    // Update total claimed amounts for each referral using tier-based commission
    // Fixed: Enable referral reward tracking with proper referred_by handling
    try {
      await connection.execute(
        `UPDATE user_stats us 
         JOIN users u ON us.user_id = u.id 
         SET us.total_claimed_from_referral = us.total_claimed_from_referral + (us.daily_tokens_earned * ?),
             us.last_referral_claim_date = ?
         WHERE u.referred_by = ? OR u.referred_by = ?`,
        [commissionRate, today, userId.toString(), user.referral_code]
      );
      console.log(`Updated referral claim tracking for user ${userId} with commission rate ${commissionRate}`);
    } catch (error) {
      console.error('Error updating referral claim tracking:', error);
      // Don't fail the claim if this update fails
    }

    const message = claimAll 
      ? `🤝 Claimed ${claimableRewards} PZPNY from all your referrals! Keep inviting friends to earn more` 
      : `🤝 Claimed ${claimableRewards} PZPNY from recent referral activity! Your friends are earning rewards`;
    
    await notificationService.create(userId, message, 'success');

    // Record friends reward activity
    await recordUserActivity(
      userId,
      'referral',
      `Claimed referral rewards from ${referralCount} friends`,
      claimableRewards,
      false
    );

    console.log(`SUCCESSFUL CLAIM: User ${userId} claimed ${claimableRewards} tokens, type: ${claimAll ? 'historical' : 'daily'}`);

    await connection.commit();

    res.json({
      success: true,
      data: {
        tokens_claimed: claimableRewards,
        referral_count: referralCount,
        claimed_all: !!claimAll
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error claiming referral rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function removeFriend(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { friend_id } = req.body;

    if (!friend_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Friend ID required' 
      });
    }

    await connection.beginTransaction();

    await connection.execute(
      'DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [userId, friend_id, friend_id, userId]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Friend removed successfully'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error removing friend:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function getReferralStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const today = new Date().toISOString().split('T')[0];
    
    const users = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    if (!users || users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = users[0] as any;
    
    const stats = await executeQuery(
      `SELECT 
         COUNT(u.id) as total_referrals,
         COALESCE(SUM(us.total_earned * 0.1), 0) as total_bonus,
         COUNT(CASE WHEN DATE(u.created_at) = CURDATE() THEN 1 ELSE NULL END) as today_referrals,
         COUNT(CASE WHEN u.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE NULL END) as week_referrals,
         COUNT(CASE WHEN u.is_premium = 1 THEN 1 ELSE NULL END) as premium_referrals,
         COUNT(CASE WHEN u.last_sync_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE NULL END) as active_referrals
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?`,
      [user.referral_code, userId.toString()]
    );

    // Get the last claim time to calculate pending since last claim
    const lastClaimQuery = await executeQuery(
      'SELECT MAX(created_at) as last_claim_time FROM referral_reward_claims WHERE user_id = ?',
      [userId]
    );
    
    const lastClaimTime = lastClaimQuery[0]?.last_claim_time || '1970-01-01 00:00:00';
    const canClaimToday = true; // Users can claim multiple times per day
    
    // Get user level and XP for tier-based commission calculation
    const userDataForCommission = await executeQuery(
      'SELECT level, experience, is_premium FROM users WHERE id = ?',
      [userId]
    );
    const userLevel = userDataForCommission[0]?.level || 1;
    const userXP = userDataForCommission[0]?.experience || 0;
    const isPremium = userDataForCommission[0]?.is_premium || false;
    
    // Get total referrals count first - use same logic as getFriends
    const referralsCount = await executeQuery(
      'SELECT COUNT(*) as count FROM users WHERE referred_by = ? OR referred_by = ?',
      [user.referral_code, userId.toString()]
    );
    const totalReferrals = referralsCount[0]?.count || 0;
    
    // Calculate tier-based commission rate
    const tierInfo = calculateReferralTier(totalReferrals, userLevel, userXP, isPremium);
    const commissionRate = tierInfo.commissionRate / 100; // Convert percentage to decimal
    
    // Calculate total historical earnings from ALL referrals
    const totalHistoricalEarningsData = await executeQuery(
      `SELECT 
         SUM(COALESCE(us.total_earned, 0)) as total_historical_earnings
       FROM users u
       LEFT JOIN user_stats us ON u.id = us.user_id
       WHERE u.referred_by = ? OR u.referred_by = ?`,
      [user.referral_code, userId.toString()]
    );
    
    // Calculate total already claimed
    const totalClaimedData = await executeQuery(
      'SELECT COALESCE(SUM(amount), 0) as total_claimed FROM referral_reward_claims WHERE user_id = ?',
      [userId]
    );
    
    // Calculate what they should have earned vs what they got
    const shouldHaveEarned = Math.floor((totalHistoricalEarningsData[0]?.total_historical_earnings || 0) * commissionRate);
    const alreadyClaimed = totalClaimedData[0]?.total_claimed || 0;
    
    // Pending rewards = missing historical rewards (if positive)
    let pendingRewards = Math.max(0, shouldHaveEarned - alreadyClaimed);
    
    console.log(`[COMMISSION DEBUG] User ${userId}:`, {
      referralCode: user.referral_code,
      commissionRate: tierInfo.commissionRate,
      totalHistoricalEarnings: totalHistoricalEarningsData[0]?.total_historical_earnings || 0,
      shouldHaveEarned: shouldHaveEarned,
      alreadyClaimed: alreadyClaimed,
      pendingRewards: pendingRewards,
      canClaimToday: canClaimToday
    });
    
    // Get the last claim date
    const lastClaim = await executeQuery(
      'SELECT claim_date FROM referral_reward_claims WHERE user_id = ? ORDER BY claim_date DESC LIMIT 1',
      [userId]
    );
    
    // Check if the user has ever made a full historical claim
    const historicalClaim = await executeQuery(
      'SELECT id FROM referral_reward_claims WHERE user_id = ? AND is_full_claim = 1 LIMIT 1',
      [userId]
    );
    
    const hasClaimedHistorical = historicalClaim.length > 0;
    const lastClaimDate = lastClaim.length > 0 ? lastClaim[0].claim_date : null;
    
    const statData = stats[0] as any;
    // Use totalReferrals from earlier calculation to avoid duplication
    
    console.log(`[ACTIVE REFERRALS DEBUG] User ${userId}:`, {
      referralCode: user.referral_code,
      totalReferrals: totalReferrals,
      activeReferrals: statData.active_referrals,
      statData: statData
    });
    
    // Use user data from earlier calculation
    // tierInfo is already calculated above

    res.json({
      success: true,
      data: {
        referralCode: user.referral_code || '',
        totalReferrals: totalReferrals,
        totalBonus: Math.floor(statData.total_bonus) || 0,
        activeReferrals: parseInt(statData.active_referrals) || 0,
        todayReferrals: parseInt(statData.today_referrals) || 0,
        weekReferrals: parseInt(statData.week_referrals) || 0,
        premiumReferrals: parseInt(statData.premium_referrals) || 0,
        pendingRewards: pendingRewards, // Will be 0 if already claimed today
        canClaimToday: canClaimToday,
        lastClaimDate: lastClaimDate,
        hasClaimedHistorical: hasClaimedHistorical,
        // New tier system
        tierLevel: tierInfo.level,
        tierName: tierInfo.name,
        commissionRate: tierInfo.commissionRate,
        nextTierReferrals: tierInfo.nextTierReferrals,
        nextTierLevel: tierInfo.nextTierLevel,
        nextTierXP: tierInfo.nextTierXP
      }
    });
  } catch (error) {
    console.error('Error getting referral stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}