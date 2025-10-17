// services/processReferralCommissions.ts
import { executeQuery, getConnection } from '../config/database';
import { broadcastToUser } from './socketService';
import { calculateReferralTier } from '../utils/referralTiers';

interface ReferralCommission {
  referrerId: number;
  commission: number;
  sourceUserId: number;
}

export async function processReferralCommissions() {
  const connection = await getConnection();
  
  try {
    // Get all users who have referrers and have earned tokens today
    const earners = await executeQuery(
      `SELECT u.id, u.referred_by, us.daily_tokens_earned,
              r.id as referrer_id, r.referral_code, r.is_premium, r.level, r.experience
       FROM users u
       JOIN user_stats us ON u.id = us.user_id
       LEFT JOIN users r ON (u.referred_by = r.referral_code OR u.referred_by = r.id)
       WHERE u.referred_by IS NOT NULL 
       AND r.id IS NOT NULL
       AND us.daily_tokens_earned > 0
       AND us.daily_last_updated = CURDATE()`
    );

    if (!earners || earners.length === 0) {
      console.log('No referral commissions to process');
      return;
    }

    await connection.beginTransaction();

    const commissions: ReferralCommission[] = [];
    
    // Get referral counts for each referrer to calculate tiers
    const referrerStats = new Map();
    for (const earner of earners) {
      if (!referrerStats.has(earner.referrer_id)) {
        const referralCount = await executeQuery(
          'SELECT COUNT(*) as count FROM users WHERE referred_by = ? OR referred_by = ?',
          [earner.referral_code, earner.referrer_id]
        );
        referrerStats.set(earner.referrer_id, {
          totalReferrals: referralCount[0]?.count || 0,
          level: earner.level || 1,
          experience: earner.experience || 0,
          isPremium: earner.is_premium || false
        });
      }
    }

    for (const earner of earners) {
      const stats = referrerStats.get(earner.referrer_id);
      
      // Calculate tier-based commission using unified system
      const tierInfo = calculateReferralTier(stats.totalReferrals, stats.level, stats.experience, stats.isPremium);
      const commissionRate = tierInfo.commissionRate / 100; // Convert percentage to decimal
      
      const commission = Math.floor(earner.daily_tokens_earned * commissionRate);
      
      if (commission > 0) {
        commissions.push({
          referrerId: earner.referrer_id,
          commission: commission,
          sourceUserId: earner.id
        });
      }
    }

    // Group commissions by referrer
    const groupedCommissions = commissions.reduce((acc, curr) => {
      if (!acc[curr.referrerId]) {
        acc[curr.referrerId] = {
          total: 0,
          sources: []
        };
      }
      acc[curr.referrerId].total += curr.commission;
      acc[curr.referrerId].sources.push(curr.sourceUserId);
      return acc;
    }, {} as Record<number, { total: number; sources: number[] }>);

    // Update referrer balances
    for (const [referrerId, data] of Object.entries(groupedCommissions)) {
      const id = parseInt(referrerId);
      
      // Update tokens
      await connection.execute(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [data.total, id]
      );
      
      // Update stats
      await connection.execute(
        `UPDATE user_stats 
         SET total_earned = total_earned + ?,
             daily_tokens_earned = daily_tokens_earned + ?
         WHERE user_id = ?`,
        [data.total, data.total, id]
      );
      
      // Create notification
      await connection.execute(
        `INSERT INTO notifications (user_id, message, type) 
         VALUES (?, ?, 'success')`,
        [id, `Earned ${data.total} PZPNY from ${data.sources.length} referral(s)!`]
      );
      
      console.log(`Processed ${data.total} commission for referrer ${id}`);
    }

    await connection.commit();
    console.log(`Processed commissions for ${Object.keys(groupedCommissions).length} referrers`);
    
    return { 
      success: true, 
      processedReferrers: Object.keys(groupedCommissions).length,
      totalCommissions: Object.values(groupedCommissions).reduce((sum, data) => sum + data.total, 0)
    };
    
  } catch (error) {
    await connection.rollback();
    console.error('Error processing referral commissions:', error);
    throw error;
  } finally {
    connection.release();
  }
}

// Process referral commissions for a specific user's earnings
export async function processReferralCommissionForUser(userId: number, tokensEarned: number) {
  try {
    console.log(`[REFERRAL DEBUG] Processing commission for user ${userId}, tokens earned: ${tokensEarned}`);
    
    // Get user's referrer and referrer stats
    const users = await executeQuery(
      `SELECT u.referred_by, r.id as referrer_id, r.is_premium, r.level, r.experience, r.referral_code
       FROM users u
       LEFT JOIN users r ON (u.referred_by = r.referral_code OR u.referred_by = r.id)
       WHERE u.id = ? AND u.referred_by IS NOT NULL AND r.id IS NOT NULL`,
      [userId]
    );
    
    console.log(`[REFERRAL DEBUG] Found ${users?.length || 0} referrer records for user ${userId}:`, users);
    
    if (!users || users.length === 0) {
      console.log(`[REFERRAL DEBUG] No referrer found for user ${userId}`);
      return; // No referrer
    }
    
    const user = users[0];
    
    // Get referrer's total referral count for tier calculation
    const referralCount = await executeQuery(
      'SELECT COUNT(*) as count FROM users WHERE referred_by = ? OR referred_by = ?',
      [user.referral_code, user.referrer_id]
    );
    
    const totalReferrals = referralCount[0]?.count || 0;
    
    // Calculate tier-based commission using unified system
    const tierInfo = calculateReferralTier(totalReferrals, user.level || 1, user.experience || 0, user.is_premium || false);
    const commissionRate = tierInfo.commissionRate / 100; // Convert percentage to decimal
    
    const commission = Math.floor(tokensEarned * commissionRate);
    
    console.log(`[REFERRAL DEBUG] Calculated commission: ${commission} (${commissionRate * 100}% of ${tokensEarned}) for referrer ${user.referrer_id} from user ${userId}`);
    
    if (commission > 0) {
      // Update referrer's balance
      console.log(`[REFERRAL DEBUG] Updating referrer ${user.referrer_id} balance with commission ${commission}`);
      await executeQuery(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [commission, user.referrer_id]
      );
      
      // Update referrer's stats
      await executeQuery(
        `UPDATE user_stats 
         SET total_earned = total_earned + ?,
             daily_tokens_earned = daily_tokens_earned + ?
         WHERE user_id = ?`,
        [commission, commission, user.referrer_id]
      );
      
      // Track the commission payment
      try {
        // Check if table exists first to avoid errors
        const tables = await executeQuery(
          "SHOW TABLES LIKE 'referral_commissions'"
        );
        
        if (tables && tables.length > 0) {
          await executeQuery(
            `INSERT INTO referral_commissions 
             (referrer_id, user_id, amount, commission_rate) 
             VALUES (?, ?, ?, ?)`,
            [user.referrer_id, userId, commission, commissionRate]
          );
        }
      } catch (error) {
        console.error('Error recording referral commission:', error);
        // Don't throw - allow the process to continue
      }
      
      // Create daily aggregated notification to prevent spam
      try {
        // Check if we already notified today
        const existingNotification = await executeQuery(
          `SELECT id FROM notifications 
           WHERE user_id = ? AND message LIKE '%referral commission%' 
           AND DATE(created_at) = CURDATE()`,
          [user.referrer_id]
        );
        
        if (existingNotification.length === 0) {
          // Only create notification if none exists today
          await executeQuery(
            `INSERT INTO notifications (user_id, message, type) 
             VALUES (?, ?, 'success')`,
            [user.referrer_id, `Earned ${commission} PZPNY from referral commission today!`]
          );
        }
      } catch (notificationError) {
        console.log('Failed to create referral notification:', notificationError.message);
      }
      
      console.log(`Paid ${commission} commission to referrer ${user.referrer_id} from user ${userId}`);
      
      // Send real-time WebSocket notification to referrer
      try {
        broadcastToUser(user.referrer_id, 'referral:commission', {
          amount: commission,
          fromUserId: userId,
          message: `Earned ${commission} PZPNY from referral commission!`,
          timestamp: new Date().toISOString()
        });
      } catch (socketError) {
        console.error('Error sending WebSocket notification:', socketError);
        // Don't throw - WebSocket failures shouldn't break the main flow
      }
    }
  } catch (error) {
    console.error('Error processing referral commission:', error);
    // Don't throw - we don't want to break the main flow
  }
}