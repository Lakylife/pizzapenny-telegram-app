// services/presaleRewardService.ts
import { executeQuery } from '../config/database';
import { achievementService } from './achievementService';
import { notificationService } from './notificationService';

export interface PresaleReward {
  bonus_tokens: number;
  achievement_id?: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
}

export async function calculatePresaleReward(
  userId: number, 
  amountTon: number,
  tokensPurchased: number,
  round: number = 1
): Promise<PresaleReward> {
  // Bonus system: 5% - 25% based on purchase amount
  let bonusPercentage = 0;
  let tier: PresaleReward['tier'] = 'bronze';
  
  if (amountTon >= 1000) {
    bonusPercentage = 0.25; // 25% bonus
    tier = 'diamond';
  } else if (amountTon >= 500) {
    bonusPercentage = 0.20; // 20% bonus
    tier = 'platinum';
  } else if (amountTon >= 100) {
    bonusPercentage = 0.15; // 15% bonus
    tier = 'gold';
  } else if (amountTon >= 50) {
    bonusPercentage = 0.10; // 10% bonus
    tier = 'silver';
  } else if (amountTon >= 10) {
    bonusPercentage = 0.05; // 5% bonus
    tier = 'bronze';
  }
  
  // Adjust bonus by round - early rounds get better bonuses
  if (round === 1) {
    bonusPercentage += 0.05; // Additional 5% for round 1
  } else if (round === 2) {
    bonusPercentage += 0.03; // Additional 3% for round 2
  } else if (round === 3) {
    bonusPercentage += 0.02; // Additional 2% for round 3
  }
  
  const bonusTokens = Math.floor(tokensPurchased * bonusPercentage);
  
  return {
    bonus_tokens: bonusTokens,
    tier
  };
}

export async function processPresaleReward(
  userId: number,
  amountTon: number,
  tokensPurchased: number,
  transactionHash: string,
  round: number = 1
): Promise<void> {
  try {
    // Calculate rewards
    const reward = await calculatePresaleReward(userId, amountTon, tokensPurchased, round);
    
    if (reward.bonus_tokens > 0) {
      // Give bonus tokens to user
      await executeQuery(
        'UPDATE users SET tokens = tokens + ?, presale_tokens = presale_tokens + ? WHERE id = ?',
        [reward.bonus_tokens, tokensPurchased, userId]
      );
      
      // Create notification
      await notificationService.create(
        userId,
        `🎁 Presale purchase bonus! You received ${reward.bonus_tokens.toLocaleString()} bonus tokens (${reward.tier} tier, Round ${round}).`,
        'success'
      );
      
      // Check and unlock presale achievements
      await checkPresaleAchievements(userId, amountTon);
      
      // Give referrer rewards if applicable
      await processReferrerReward(userId, amountTon, round);
    }
  } catch (error) {
    console.error('Error processing presale reward:', error);
    throw error;
  }
}

async function checkPresaleAchievements(userId: number, totalAmountTon: number): Promise<void> {
  // Get user's total presale purchases
  const purchases = await executeQuery(`
    SELECT 
      COUNT(*) as purchase_count,
      COALESCE(SUM(amount_ton), 0) as total_spent
    FROM presale_purchases 
    WHERE user_id = ? AND status = 'completed'
  `, [userId]);
  
  const { purchase_count, total_spent } = purchases[0] as any;
  const totalSpent = parseFloat(total_spent) + totalAmountTon;
  
  // Check for achievements
  const achievements = await executeQuery(`
    SELECT id, name, requirements 
    FROM achievements 
    WHERE category = 'presale' AND requirements IS NOT NULL
  `);
  
  for (const achievement of achievements as any[]) {
    const requirements = JSON.parse(achievement.requirements);
    
    if (requirements.presale_ton && totalSpent >= requirements.presale_ton) {
      await achievementService.checkAchievements(userId, 'presale');
    }
    
    if (requirements.presale_purchases && purchase_count >= requirements.presale_purchases) {
      await achievementService.checkAchievements(userId, 'presale');
    }
  }
}

async function processReferrerReward(userId: number, amountTon: number, round: number = 1): Promise<void> {
  // Get user's referrer
  const users = await executeQuery(
    'SELECT referred_by FROM users WHERE id = ?',
    [userId]
  );
  
  if (!users || users.length === 0) return;
  
  const user = users[0] as any;
  const referrerId = user.referred_by;
  
  if (!referrerId) return;
  
  // Get referrer details
  const referrers = await executeQuery(
    'SELECT id, level, is_premium FROM users WHERE id = ?',
    [referrerId]
  );
  
  if (!referrers || referrers.length === 0) return;
  
  const referrer = referrers[0] as any;
  
  // Calculate referrer reward (1% - 7% based on their level, premium status, and round)
  let rewardPercentage = 0.01; // 1% base
  
  if (referrer.level >= 20) rewardPercentage += 0.01; // +1%
  if (referrer.level >= 50) rewardPercentage += 0.01; // +1%
  if (referrer.is_premium) rewardPercentage += 0.02; // +2%
  
  // Early rounds provide better referral rewards
  if (round === 1) {
    rewardPercentage += 0.02; // Additional 2% for round 1
  } else if (round === 2) {
    rewardPercentage += 0.01; // Additional 1% for round 2
  }
  
  // Get the token price for the current round
  const roundPrices = [0.00005, 0.00008, 0.00012, 0.00015];
  const tokenPrice = roundPrices[round - 1] || 0.00008;
  
  // Calculate referrer rewards in tokens
  const referrerReward = Math.floor(amountTon * rewardPercentage / tokenPrice);
  
  if (referrerReward > 0) {
    // Give tokens to referrer
    await executeQuery(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [referrerReward, referrerId]
    );
    
    // Create notification for referrer
    await notificationService.create(
      referrerId,
      `🎉 Your referral made a presale purchase in Round ${round}! You earned ${referrerReward.toLocaleString()} tokens.`,
      'success'
    );
  }
}

export const presaleRewardService = {
  calculatePresaleReward,
  processPresaleReward
};