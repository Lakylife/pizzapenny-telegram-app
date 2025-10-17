// controllers/farmingController.ts
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { notificationService } from '../services/notificationService';
import { processReferralCommissionForUser } from '../services/processReferralCommissions';
import { recordUserActivity } from '../services/activityService';
import { trackDailyPerformance } from '../services/taskVerificationService';
import { broadcastDailyStatsUpdate } from '../services/socketService';
import { updateUserLevel } from '../services/levelRewardsService';
import { getLevelBonus, getBonusMultiplier } from '../config/levelBonuses';

export async function getFarmingStatus(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const users = await executeQuery(
      'SELECT level FROM users WHERE id = ?',
      [userId]
    );
    const userLevel = users[0]?.level || 1;
    
    const activeSessions = await executeQuery(
      `SELECT * FROM farming_sessions 
       WHERE user_id = ? AND is_active = 1 
       ORDER BY start_time DESC LIMIT 1`,
      [userId]
    );

    const unclaimedSessions = await executeQuery(
      `SELECT * FROM farming_sessions 
       WHERE user_id = ? AND is_active = 0 AND tokens_earned > 0 AND (claimed IS NULL OR claimed = 0)`,
      [userId]
    );

    let isActive = false;
    let claimableTokens = 0;
    let remainingTime = 0;
    let accumulatedTokens = 0;

    if ((activeSessions as any).length > 0) {
      const session = (activeSessions as any)[0];
      const currentTime = new Date();
      const startTime = new Date(session.start_time);
      const elapsedSeconds = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000);
      
      const totalSeconds = 8 * 60 * 60;
      remainingTime = Math.max(0, totalSeconds - elapsedSeconds);
      
      const baseRate = 5;
      const levelBonusData = getLevelBonus(userLevel);
      const levelMultiplier = getBonusMultiplier(levelBonusData.farmingBonus);
      const premiumMultiplier = session.premium_multiplier || 1.0;
      const tokensPerMinute = baseRate * levelMultiplier * premiumMultiplier;
      
      console.log(`[FARMING] Level ${userLevel} farming bonus: ${levelBonusData.farmingBonus}% (multiplier: ${levelMultiplier})`);
      const elapsedMinutes = elapsedSeconds / 60;
      accumulatedTokens = Math.floor(elapsedMinutes * tokensPerMinute);
      
      console.log(`[STATUS DEBUG] User ${userId} level: ${userLevel}, elapsedMinutes: ${elapsedMinutes}, accumulatedTokens: ${accumulatedTokens}, remainingTime: ${remainingTime}`);
      
      if (remainingTime > 0) {
        isActive = true;
      } else {
        // Session finished - calculate claimable tokens but DON'T add to balance yet
        const totalMinutes = totalSeconds / 60;
        claimableTokens = Math.floor(totalMinutes * tokensPerMinute);
        
        console.log(`[STATUS DEBUG] Session finished - totalMinutes: ${totalMinutes}, claimableTokens: ${claimableTokens}`);
        
        // Mark session as finished but NOT claimed yet (tokens_earned will be set during claim)
        await executeQuery(
          `UPDATE farming_sessions 
           SET is_active = 0, end_time = NOW()
           WHERE id = ? AND tokens_earned = 0`,
          [session.id]
        );
        
        // Add this finished session to claimable (but tokens not yet earned)
        isActive = false;
      }
    }

    if ((unclaimedSessions as any).length > 0) {
      for (const session of (unclaimedSessions as any)) {
        claimableTokens += session.tokens_earned;
      }
    }

    res.json({
      success: true,
      isActive: isActive,
      claimableTokens: claimableTokens,
      remainingTime: remainingTime,
      accumulatedTokens: accumulatedTokens,
      data: {
        isActive: isActive,
        claimableTokens: claimableTokens,
        remainingTime: remainingTime,
        accumulatedTokens: accumulatedTokens
      }
    });
  } catch (error) {
    console.error('Error getting farming status:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function startFarming(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      await connection.beginTransaction();
      const userId = req.user!.id;
      
      // Check if active session already exists
      const [activeSessions] = await connection.execute(
        'SELECT id FROM farming_sessions WHERE user_id = ? AND is_active = 1',
        [userId]
      );

      if ((activeSessions as any).length > 0) {
        await connection.rollback();
        connection.release();
        return res.status(400).json({ 
          success: false, 
          message: 'Farming session already active' 
        });
      }

      // Get user premium status
      const [users] = await connection.execute(
        'SELECT is_premium FROM users WHERE id = ?',
        [userId]
      );

      if (!users || (users as any).length === 0) {
        await connection.rollback();
        connection.release();
        return res.status(404).json({ 
          success: false, 
          message: 'User not found' 
        });
      }

      const isPremium = (users as any)[0].is_premium;
      const premiumMultiplier = isPremium ? 1.33 : 1.0;

      // Try to insert the farming session with retry logic for lock timeouts
      try {
        const [result] = await connection.execute(
          `INSERT INTO farming_sessions 
           (user_id, start_time, premium_multiplier, is_active) 
           VALUES (?, NOW(), ?, 1)`,
          [userId, premiumMultiplier]
        );
        
        await connection.commit();
        connection.release();
        
        return res.json({
          success: true,
          data: {
            session_id: (result as any).insertId,
            premium_multiplier: premiumMultiplier,
            message: `Farming started! ${isPremium ? 'Premium bonus +33%' : ''} - 8 hours until completion`
          }
        });
      } catch (error: any) {
        await connection.rollback();
        
        // Retry on lock timeout or deadlock
        if ((error.code === 'ER_LOCK_WAIT_TIMEOUT' || error.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
          attempt++;
          console.warn(`Database lock error when starting farming for user ${userId}, retrying (${attempt}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
          continue;
        }
        
        throw error; // Re-throw for non-retryable errors
      }
    } catch (error: any) {
      console.error('Error starting farming:', error);
      
      // Final error handling
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back transaction:', rollbackError);
      }
      
      connection.release();
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to start farming session' 
      });
    }
  }
  
  // If we reach here, all retries failed
  connection.release();
  return res.status(503).json({ 
    success: false, 
    message: 'Service temporarily unavailable. Please try again later.' 
  });
}

export async function stopFarming(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      const userId = req.user!.id;

      await connection.beginTransaction();

      // Find active session
      const [sessions] = await connection.execute(
        `SELECT * FROM farming_sessions 
         WHERE user_id = ? AND is_active = 1`,
        [userId]
      );

      if (!sessions || (sessions as any).length === 0) {
        await connection.rollback();
        connection.release();
        return res.status(404).json({ 
          success: false, 
          message: 'Active session not found' 
        });
      }

      const session = (sessions as any)[0];
      const currentTime = new Date();
      const startTime = new Date(session.start_time);
      const elapsedMinutes = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000 / 60);
      
      const baseRate = 5;
      const tokensEarned = Math.floor(elapsedMinutes * baseRate * (session.premium_multiplier || 1.0));

      try {
        // Update farming session - can cause lock timeout
        await connection.execute(
          `UPDATE farming_sessions 
           SET is_active = 0, end_time = NOW(), tokens_earned = ? 
           WHERE id = ?`,
          [tokensEarned, session.id]
        );

        // Update user stats
        await connection.execute(
          `UPDATE user_stats 
           SET farming_hours = farming_hours + ?, 
               total_earned = total_earned + ?,
               daily_tokens_earned = daily_tokens_earned + ?
           WHERE user_id = ?`,
          [Math.floor(elapsedMinutes / 60), tokensEarned, tokensEarned, userId]
        );

        await connection.commit();
        connection.release();

        return res.json({
          success: true,
          data: {
            tokens_earned: tokensEarned,
            duration_minutes: elapsedMinutes
          }
        });
      } catch (dbError: any) {
        await connection.rollback();
        
        // Retry on lock timeout or deadlock
        if ((dbError.code === 'ER_LOCK_WAIT_TIMEOUT' || dbError.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
          attempt++;
          console.warn(`Database lock error when stopping farming for user ${userId}, retrying (${attempt}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
          continue;
        }
        
        throw dbError; // Re-throw for non-retryable errors
      }
    } catch (error: any) {
      console.error('Error stopping farming:', error);
      
      // Final error handling
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back transaction:', rollbackError);
      }
      
      connection.release();
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to stop farming session' 
      });
    }
  }
  
  // If we reach here, all retries failed
  connection.release();
  return res.status(503).json({ 
    success: false, 
    message: 'Service temporarily unavailable. Please try again later.' 
  });
}

export async function claimRewards(req: AuthRequest, res: Response) {
  console.log(`[CLAIM DEBUG] claimRewards endpoint called`);
  const connection = await getConnection();
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      const userId = req.user!.id;
      console.log(`[CLAIM DEBUG] Starting claim attempt ${attempt + 1} for user ${userId}`);

      // Check if claimed_at column exists - do this outside transaction to avoid locking
      const columns = await connection.execute(
        `SHOW COLUMNS FROM farming_sessions WHERE Field = 'claimed_at'`
      );
      const hasClaimedAt = (columns[0] as any).length > 0;

      await connection.beginTransaction();

      // Find sessions to claim - check both active sessions that finished and unclaimed sessions
      const [activeSessions] = await connection.execute(
        `SELECT * FROM farming_sessions 
         WHERE user_id = ? AND is_active = 1 AND TIMESTAMPDIFF(SECOND, start_time, NOW()) >= 28800 
         ORDER BY start_time DESC LIMIT 1`,
        [userId]
      );

      const [unclaimedSessions] = await connection.execute(
        `SELECT * FROM farming_sessions 
         WHERE user_id = ? AND is_active = 0 AND (claimed IS NULL OR claimed = 0)
         AND (tokens_earned > 0 OR (tokens_earned = 0 AND end_time IS NOT NULL))`,
        [userId]
      );
      
      console.log(`[CLAIM DEBUG] Found ${(activeSessions as any).length} active sessions and ${(unclaimedSessions as any).length} unclaimed sessions for user ${userId}`);

      let sessions = [...(unclaimedSessions as any)];

      // If there's an active session that has finished, mark it as completed and add to claimable
      if ((activeSessions as any).length > 0) {
        const activeSession = (activeSessions as any)[0];
        
        // Get user level for proper calculation
        const [userRows] = await connection.execute(
          'SELECT level FROM users WHERE id = ?',
          [userId]
        );
        const userLevel = (userRows as any)[0]?.level || 1;
        
        console.log(`[CLAIM DEBUG] User ${userId} level: ${userLevel}`);
        
        const baseRate = 5;
        const levelBonusData = getLevelBonus(userLevel);
        const levelMultiplier = getBonusMultiplier(levelBonusData.farmingBonus);
        const premiumMultiplier = activeSession.premium_multiplier || 1.0;
        const tokensPerMinute = baseRate * levelMultiplier * premiumMultiplier;
        const totalMinutes = 8 * 60; // 8 hours
        const claimableFromActive = Math.floor(totalMinutes * tokensPerMinute);
        
        console.log(`[CLAIM DEBUG] User level ${userLevel}: Farming bonus=${levelBonusData.farmingBonus}%, multiplier=${levelMultiplier}`);
        console.log(`[CLAIM DEBUG] Calculation: baseRate=${baseRate}, levelMultiplier=${levelMultiplier}, premiumMultiplier=${premiumMultiplier}, tokensPerMinute=${tokensPerMinute}, claimableFromActive=${claimableFromActive}`);
        
        await connection.execute(
          `UPDATE farming_sessions 
           SET is_active = 0, end_time = NOW(), tokens_earned = ? 
           WHERE id = ?`,
          [claimableFromActive, activeSession.id]
        );
        
        sessions.push({
          ...activeSession,
          tokens_earned: claimableFromActive,
          is_active: 0
        });
      }

      if ((sessions as any).length === 0) {
        console.log(`[CLAIM DEBUG] No sessions to claim for user ${userId}`);
        await connection.rollback();
        connection.release();
        return res.status(200).json({ 
          success: true, 
          message: 'No rewards to claim',
          data: {
            claimed: 0,
            totalBalance: 0
          }
        });
      }

      let totalRewards = 0;
      const sessionIds = [];
      const sessionUpdates = [];
      
      // Get user level for calculating tokens for sessions that don't have tokens_earned yet
      const [userRows] = await connection.execute(
        'SELECT level FROM users WHERE id = ?',
        [userId]
      );
      const userLevel = (userRows as any)[0]?.level || 1;
      
      for (const session of (sessions as any)) {
        sessionIds.push(session.id);
        
        if (session.tokens_earned > 0) {
          // Session already has calculated tokens
          totalRewards += session.tokens_earned;
        } else {
          // Session finished but tokens not calculated yet - calculate now
          const baseRate = 5;
          const levelBonusData = getLevelBonus(userLevel);
          const levelMultiplier = getBonusMultiplier(levelBonusData.farmingBonus);
          const premiumMultiplier = session.premium_multiplier || 1.0;
          const tokensPerMinute = baseRate * levelMultiplier * premiumMultiplier;
          const totalMinutes = 8 * 60; // 8 hours
          const calculatedTokens = Math.floor(totalMinutes * tokensPerMinute);
          
          totalRewards += calculatedTokens;
          sessionUpdates.push({ id: session.id, tokens: calculatedTokens });
          
          console.log(`[CLAIM DEBUG] Calculating tokens for session ${session.id}: ${calculatedTokens} tokens`);
        }
      }

      if (totalRewards === 0) {
        await connection.rollback();
        connection.release();
        return res.status(200).json({ 
          success: true, 
          message: 'No unclaimed rewards',
          data: {
            claimed: 0,
            totalBalance: 0
          }
        });
      }

      try {
        // First, update tokens_earned for sessions that don't have it yet
        for (const update of sessionUpdates) {
          await connection.execute(
            'UPDATE farming_sessions SET tokens_earned = ? WHERE id = ?',
            [update.tokens, update.id]
          );
        }
        
        // Then mark all sessions as claimed
        const updateQuery = hasClaimedAt
          ? `UPDATE farming_sessions 
             SET claimed = 1, claimed_at = NOW() 
             WHERE id IN (${sessionIds.map(() => '?').join(',')})`
          : `UPDATE farming_sessions 
             SET claimed = 1 
             WHERE id IN (${sessionIds.map(() => '?').join(',')})`;
        
        await connection.execute(updateQuery, sessionIds);

        // Update user tokens and stats
        await connection.execute(
          'UPDATE users SET tokens = tokens + ? WHERE id = ?',
          [totalRewards, userId]
        );

        await connection.execute(
          `UPDATE user_stats 
           SET total_earned = total_earned + ?,
               daily_tokens_earned = daily_tokens_earned + ?
           WHERE user_id = ?`,
          [totalRewards, totalRewards, userId]
        );

        const experienceGained = Math.floor(totalRewards / 10);
        await connection.execute(
          'UPDATE users SET experience = experience + ? WHERE id = ?',
          [experienceGained, userId]
        );

        // Update user level based on new XP
        try {
          const levelResult = await updateUserLevel(userId, connection);
          if (levelResult.levelChanged) {
            console.log(`[FARMING CLAIM] User ${userId} leveled up from ${levelResult.oldLevel} to ${levelResult.newLevel}`);
          }
        } catch (error) {
          console.warn(`Could not update user level for user ${userId}, but farming rewards were processed:`, error);
        }

        // Non-critical operations wrapped in try/catch
        // Create notification but handle failure gracefully
        try {
          await notificationService.create(
            userId, 
            `🌱 Farming Complete! Harvested ${totalRewards} PZPNY tokens from your 8-hour farming session`, 
            'success'
          );
        } catch (notificationError) {
          console.warn(`Could not create notification for farming reward claim for user ${userId}, but rewards were processed:`, notificationError);
          // Continue processing - notification is not critical
        }

        // Record user activity but handle failure gracefully
        try {
          await recordUserActivity(
            userId,
            'farming',
            'Claimed farming rewards',
            totalRewards,
            false
          );
        } catch (activityError) {
          console.warn(`Could not record user activity for farming reward claim for user ${userId}, but rewards were processed:`, activityError);
          // Continue processing - activity logging is not critical
        }

        // Track daily performance but handle failure gracefully
        try {
          await trackDailyPerformance(userId, totalRewards, experienceGained, false, connection);
        } catch (performanceError) {
          console.warn(`Could not track daily performance for farming reward claim for user ${userId}, but rewards were processed:`, performanceError);
          // Continue processing - daily performance tracking is not critical
        }

        await connection.commit();

        // Process referral commission but handle failure gracefully (it's outside the main transaction)
        try {
          await processReferralCommissionForUser(userId, totalRewards);
        } catch (referralError) {
          console.error(`Error processing referral commission for user ${userId}, but the main reward transaction was successful:`, referralError);
          // Continue processing - referral commission is handled in a separate transaction
        }

        // Get updated user info
        const [updatedUser] = await connection.execute(
          'SELECT tokens, experience, level FROM users WHERE id = ?',
          [userId]
        );

        console.log(`[CLAIM DEBUG] Successfully claimed ${totalRewards} tokens for user ${userId}`);
        connection.release();

        // Emit real-time stats update
        broadcastDailyStatsUpdate(userId);

        return res.json({
          success: true,
          data: {
            tokens_claimed: totalRewards,
            experience_gained: experienceGained,
            new_total_tokens: (updatedUser as any)[0].tokens,
            new_experience: (updatedUser as any)[0].experience,
            new_level: (updatedUser as any)[0].level
          }
        });
        
      } catch (dbError: any) {
        await connection.rollback();
        
        // Retry on lock timeout or deadlock
        if ((dbError.code === 'ER_LOCK_WAIT_TIMEOUT' || dbError.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
          attempt++;
          console.warn(`Database lock error when claiming farming rewards for user ${userId}, retrying (${attempt}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
          continue;
        }
        
        throw dbError; // Re-throw for non-retryable errors
      }
    } catch (error: any) {
      console.error('Error claiming rewards:', error);
      
      // Final error handling
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back transaction:', rollbackError);
      }
      
      connection.release();
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to claim farming rewards' 
      });
    }
  }
  
  // If we reach here, all retries failed
  connection.release();
  return res.status(503).json({ 
    success: false, 
    message: 'Service temporarily unavailable. Please try again later.' 
  });
}