// middleware/autoProcessRewards.ts
import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { processLevelRewards } from '../services/levelRewardsService';
import { logger } from '../utils/logger';

/**
 * Middleware to automatically process level rewards for users
 * This runs after authentication to ensure level rewards are processed
 * without requiring manual claims
 */
export async function autoProcessLevelRewards(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Skip if no user is authenticated
    if (!req.user || !req.user.id) {
      next();
      return;
    }

    const userId = req.user.id;
    
    // Process any pending level rewards
    const result = await processLevelRewards(userId);
    
    if (result.success && result.totalRewarded) {
      logger.info(`Auto-processed level rewards for user ${userId}: ${result.totalRewarded} tokens for levels ${result.levelsRewarded?.join(', ')}`);
    }
    
    // Continue to the next middleware/controller regardless of the reward processing result
    next();
  } catch (error) {
    // Log the error but don't interrupt the request flow
    logger.error('Error in auto-processing level rewards:', error);
    next();
  }
}