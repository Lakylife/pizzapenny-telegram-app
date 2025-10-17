import { getConnection } from "../config/database";
import { logger } from "../utils/logger";
import { notificationService } from "./notificationService";

/**
 * Calculate rewards for a specific level
 * @param level The level to calculate rewards for
 * @param isPremium Whether the user is premium
 * @returns The token amount for the level
 */
export const calculateLevelReward = (level: number, isPremium: boolean): number => {
  // Improved reward calculation with better scaling
  let baseReward: number;
  
  if (level <= 5) {
    // Early levels: 1000 + 150 * level
    baseReward = 1000 + (150 * level);
  } else if (level <= 10) {
    // Mid levels: quadratic scaling
    baseReward = 1500 + (level * level * 15);
  } else if (level <= 20) {
    // Higher levels: steeper scaling
    baseReward = 2500 + (level * level * 18);
  } else {
    // End game levels: very steep scaling
    baseReward = 4000 + (level * level * 20);
  }
  
  // Premium users get 3x more rewards than non-premium users
  if (isPremium) {
    baseReward = Math.floor(baseReward * 3);
  }
  
  return baseReward;
};

/**
 * Calculate the XP needed for a level
 * @param level The level to calculate for
 * @param isPremium Whether the user is premium
 * @returns The amount of XP needed for this level
 */
export const getRequiredExperience = (level: number, isPremium: boolean): number => {
  // Original calculation was approximately level * 1000
  // New calculation makes it harder for non-premium and easier for premium
  
  if (level <= 1) return 0;
  
  // For premium users, reduce XP requirements by 40%
  const baseRequirement = level * 1000;
  return isPremium ? Math.floor(baseRequirement * 0.6) : baseRequirement;
};

/**
 * Calculate what level a user should be based on their current XP
 * @param currentXP The user's current experience points
 * @param isPremium Whether the user is premium
 * @returns The level the user should be at
 */
export const calculateLevelFromXP = (currentXP: number, isPremium: boolean): number => {
  // Simple calculation based on XP requirements
  // Premium users need 600 XP per level (60% of normal)
  // Non-premium users need 1000 XP per level
  
  const xpPerLevel = isPremium ? 600 : 1000;
  let level = Math.floor(currentXP / xpPerLevel) + 1;
  
  // Cap at level 100
  if (level > 100) level = 100;
  
  return level;
};

/**
 * Update user's level based on their current XP and process any level rewards
 * @param userId The user ID
 * @param connection Optional database connection (for transactions)
 * @returns Object containing the result and any level changes
 */
export const updateUserLevel = async (userId: number, connection?: any): Promise<{
  success: boolean;
  levelChanged: boolean;
  oldLevel?: number;
  newLevel?: number;
  message?: string;
}> => {
  let conn = connection;
  let shouldRelease = false;
  
  if (!conn) {
    conn = await getConnection();
    shouldRelease = true;
  }
  
  try {
    // Get user's current XP, level, and premium status
    const [users] = await conn.execute(
      'SELECT experience, level, is_premium FROM users WHERE id = ?',
      [userId]
    );
    
    if (!users || (users as any[]).length === 0) {
      return {
        success: false,
        levelChanged: false,
        message: 'User not found'
      };
    }
    
    const user = users[0] as any;
    const currentXP = user.experience || 0;
    const currentLevel = user.level || 1;
    const isPremium = !!user.is_premium;
    
    // Calculate what level the user should be
    const correctLevel = calculateLevelFromXP(currentXP, isPremium);
    
    console.log(`[LEVEL DEBUG] User ${userId}: currentXP=${currentXP}, currentLevel=${currentLevel}, calculatedLevel=${correctLevel}, isPremium=${isPremium}`);
    
    // If level needs to be updated (both increase and decrease)
    if (correctLevel !== currentLevel) {
      // Update the user's level
      await conn.execute(
        'UPDATE users SET level = ? WHERE id = ?',
        [correctLevel, userId]
      );
      
      console.log(`[LEVEL FIX] Updated user ${userId} from level ${currentLevel} to ${correctLevel}`);
      
      return {
        success: true,
        levelChanged: true,
        oldLevel: currentLevel,
        newLevel: correctLevel,
        message: `Level corrected from ${currentLevel} to ${correctLevel}`
      };
    }
    
    return {
      success: true,
      levelChanged: false,
      oldLevel: currentLevel,
      newLevel: currentLevel,
      message: 'Level is already correct'
    };
    
  } catch (error: any) {
    logger.error(`Error updating user level for user ${userId}:`, error);
    return {
      success: false,
      levelChanged: false,
      message: `Error updating level: ${error.message}`
    };
  } finally {
    if (shouldRelease && conn) {
      conn.release();
    }
  }
};

/**
 * Process pending level rewards for a user
 * @param userId The user ID
 * @returns Object containing the result of the operation
 */
export const processLevelRewards = async (userId: number): Promise<{ 
  success: boolean;
  message: string;
  totalRewarded?: number;
  levelsRewarded?: number[];
}> => {
  const connection = await getConnection();
  const maxRetries = 3;
  let attempt = 0;

  while (attempt < maxRetries) {
    try {
      await connection.beginTransaction();
      
      // Lock user row to prevent concurrent updates
      const [users] = await connection.execute(
        'SELECT level, is_premium, last_rewarded_level FROM users WHERE id = ? FOR UPDATE',
        [userId]
      );
      
      if (!users || (users as any[]).length === 0) {
        await connection.rollback();
        return { 
          success: false,
          message: 'User not found' 
        };
      }
      
      const user = users[0] as any;
      const currentLevel = user.level || 1;
      const lastRewardedLevel = user.last_rewarded_level || 0;
      const isPremium = !!user.is_premium;
      
      // Check if there are levels to reward
      if (lastRewardedLevel >= currentLevel) {
        console.log(`[DEBUG] No pending level rewards for user ${userId}: lastRewardedLevel=${lastRewardedLevel}, currentLevel=${currentLevel}`);
        await connection.rollback();
        return { 
          success: false,
          message: 'No rewards available to claim at this time' 
        };
      }
      
      console.log(`[DEBUG] Found levels to reward for user ${userId}: lastRewardedLevel=${lastRewardedLevel}, currentLevel=${currentLevel}`);
      
      // Calculate total rewards
      let totalReward = 0;
      const levelsRewarded = [];
      const notifications = [];
      
      // First calculate all rewards without doing any database operations
      for (let level = lastRewardedLevel + 1; level <= currentLevel; level++) {
        const levelReward = calculateLevelReward(level, isPremium);
        totalReward += levelReward;
        levelsRewarded.push(level);
        
        // Log each level reward
        logger.info(`Processing level ${level} reward for user ${userId}: ${levelReward} tokens`);
        
        // Store notification data for later - no database operation here
        notifications.push({
          level,
          reward: levelReward,
          message: `🎉 Level ${level} reached! You received ${levelReward} PZPNY as a reward!`
        });
      }
      
      // Update user balance first
      await connection.execute(
        'UPDATE users SET tokens = tokens + ?, last_rewarded_level = ? WHERE id = ?',
        [totalReward, currentLevel, userId]
      );
      
      // After the main balance update, try to add notifications without blocking the main transaction
      for (const notification of notifications) {
        try {
          await notificationService.create(
            userId, 
            notification.message, 
            'success'
          );
        } catch (error: any) {
          // Just log the error but don't stop the rewards process
          logger.warn(`Could not create notification for level ${notification.level}, but rewards were processed: ${error.message}`);
        }
      }
      
      console.log(`[DEBUG] Processing level rewards for user ${userId}: ${totalReward} tokens for levels ${levelsRewarded.join(', ')}`);
      
      // We've already updated the user's balance above, so here we just record the transaction history
      // but don't let any errors prevent the level rewards from being processed
      try {
        // We already updated the tokens in the users table, so this transaction record is just for history
        // Use the ID of the user as both sender and recipient if from_user_id can't be null - at least it's a valid user
        const systemUserId = userId; // Use the same user ID as a fallback
        
        // Use a simple approach that works for any schema
        try {
          // Try to determine if the type column exists
          try {
            await connection.execute(
              'INSERT INTO token_transactions (from_user_id, to_user_id, amount, fee, status, type, description) VALUES (?, ?, ?, 0, "completed", "level_reward", ?)',
              [systemUserId, userId, totalReward, `Level rewards for levels ${levelsRewarded.join(', ')}`]
            );
          } catch (error: any) {
            // If type column doesn't exist, try without it
            if (error.code === 'ER_BAD_FIELD_ERROR' && error.message.includes('type')) {
              await connection.execute(
                'INSERT INTO token_transactions (from_user_id, to_user_id, amount, fee, status, description) VALUES (?, ?, ?, 0, "completed", ?)',
                [systemUserId, userId, totalReward, `Level rewards for levels ${levelsRewarded.join(', ')}`]
              );
            } else {
              // Handle null constraint error
              if (error.code === 'ER_BAD_NULL_ERROR' && error.message.includes('from_user_id')) {
                // Try inserting with the user themselves as the sender
                await connection.execute(
                  'INSERT INTO token_transactions (from_user_id, to_user_id, amount, fee, status, description) VALUES (?, ?, ?, 0, "completed", ?)',
                  [userId, userId, totalReward, `Level rewards for levels ${levelsRewarded.join(', ')}`]
                );
              } else {
                throw error;
              }
            }
          }
        } catch (error: any) {
          // Log error but continue - we've already updated the user's balance
          logger.error(`Failed to record transaction history for level rewards (but user balance was updated): ${error.message}`);
        }
      } catch (error) {
        // Just log the error but don't fail the transaction - the user already got their rewards
        logger.error('Error recording level reward transaction history, but user balance was updated:', error);
      }
      
      await connection.commit();
      
      return {
        success: true,
        message: `Rewarded ${totalReward} PZPNY for level${levelsRewarded.length > 1 ? 's' : ''} ${levelsRewarded.join(', ')}`,
        totalRewarded: totalReward,
        levelsRewarded
      };
    } catch (error: any) {
      await connection.rollback();
      if ((error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT') && attempt < maxRetries - 1) {
        attempt++;
        logger.warn(`Lock error detected for user ${userId}, retrying (${attempt}/${maxRetries})`, { error });
        await new Promise(resolve => setTimeout(resolve, 100 * attempt));
        continue;
      }
      logger.error('Error processing level rewards:', error);
      return {
        success: false,
        message: 'Internal server error processing level rewards',
        totalRewarded: 0,
        levelsRewarded: []
      };
    } finally {
      connection.release();
    }
  }

  return {
    success: false,
    message: 'Failed to process level rewards after multiple attempts',
    totalRewarded: 0,
    levelsRewarded: []
  };
};

/**
 * Process level rewards for all users who haven't received them yet
 */
export const processAllPendingLevelRewards = async (): Promise<{
  success: boolean;
  usersProcessed: number;
  totalTokensRewarded: number;
}> => {
  const connection = await getConnection();
  
  try {
    // Find users with pending level rewards
    const [users] = await connection.execute(
      'SELECT id, level, is_premium, last_rewarded_level FROM users WHERE level > COALESCE(last_rewarded_level, 0) OR last_rewarded_level IS NULL'
    );
    
    if (!users || (users as any[]).length === 0) {
      return {
        success: true,
        usersProcessed: 0,
        totalTokensRewarded: 0
      };
    }
    
    let usersProcessed = 0;
    let totalTokensRewarded = 0;
    
    // Process each user sequentially to avoid lock contention
    for (const user of users as any[]) {
      const result = await processLevelRewards(user.id);
      if (result.success) {
        usersProcessed++;
        totalTokensRewarded += result.totalRewarded || 0;
      }
    }
    
    return {
      success: true,
      usersProcessed,
      totalTokensRewarded
    };
  } catch (error) {
    logger.error('Error processing all pending level rewards:', error);
    return {
      success: false,
      usersProcessed: 0,
      totalTokensRewarded: 0
    };
  } finally {
    connection.release();
  }
};

// For backward compatibility
export const calculateReward = calculateLevelReward;
