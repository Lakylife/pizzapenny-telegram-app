// services/simple-levelRewardsService.ts
import { getConnection } from "../config/database";
import { logger } from "../utils/logger";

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
  
  // Premium users get 50% more (increased from 33%)
  if (isPremium) {
    baseReward = Math.floor(baseReward * 1.5);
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
  
  try {
    await connection.beginTransaction();
    
    // Get user information
    const [users] = await connection.execute(
      'SELECT level, is_premium, last_rewarded_level FROM users WHERE id = ?',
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
      await connection.rollback();
      return { 
        success: false,
        message: 'No pending level rewards' 
      };
    }
    
    // Calculate total rewards
    let totalReward = 0;
    const levelsRewarded = [];
    
    for (let level = lastRewardedLevel + 1; level <= currentLevel; level++) {
      const levelReward = calculateLevelReward(level, isPremium);
      totalReward += levelReward;
      levelsRewarded.push(level);
      
      // Log each level reward
      logger.info(`Processing level ${level} reward for user ${userId}: ${levelReward} tokens`);
      
      // Create individual notification for each level
      await connection.execute(
        'INSERT INTO notifications (user_id, message, type, title) VALUES (?, ?, "success", "")',
        [userId, `🎉 Level ${level} reached! You received ${levelReward} PZPNY as a reward!`]
      );
    }
    
    // Update user balance
    await connection.execute(
      'UPDATE users SET tokens = tokens + ?, last_rewarded_level = ? WHERE id = ?',
      [totalReward, currentLevel, userId]
    );
    
    // Add to transaction history
    await connection.execute(
      'INSERT INTO token_transactions (recipient_id, amount, type, description) VALUES (?, ?, "level_reward", ?)',
      [userId, totalReward, `Level rewards for levels ${levelsRewarded.join(', ')}`]
    );
    
    await connection.commit();
    
    return {
      success: true,
      message: `Rewarded ${totalReward} PZPNY for level${levelsRewarded.length > 1 ? 's' : ''} ${levelsRewarded.join(', ')}`,
      totalRewarded: totalReward,
      levelsRewarded
    };
  } catch (error) {
    await connection.rollback();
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
    
    // Process each user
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