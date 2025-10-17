// services/referralRewardService.ts
import { executeQuery } from '../config/database';

export interface ReferralReward {
  baseReward: number;
  levelBonus: number;
  premiumBonus: number;
  totalReward: number;
}

export async function calculateReferralReward(referrerId: number, referredId: number): Promise<ReferralReward> {
  // Get referrer's details
  const referrerData = await executeQuery(
    'SELECT level, is_premium FROM users WHERE id = ?',
    [referrerId]
  );
  
  if (!referrerData || referrerData.length === 0) {
    return {
      baseReward: 0,
      levelBonus: 0,
      premiumBonus: 0,
      totalReward: 0
    };
  }
  
  const referrer = referrerData[0];
  
  // Base reward for inviting someone
  const baseReward = 500; // 500 tokens base reward
  
  // Level bonus: 50 tokens per level
  const levelBonus = referrer.level * 50;
  
  // Premium bonus: 50% extra if premium
  const premiumBonus = referrer.is_premium ? (baseReward + levelBonus) * 0.5 : 0;
  
  // Total reward
  const totalReward = Math.floor(baseReward + levelBonus + premiumBonus);
  
  return {
    baseReward,
    levelBonus,
    premiumBonus,
    totalReward
  };
}

export async function calculateReferredUserBonus(referredId: number): Promise<number> {
  // Get referred user's details
  const userData = await executeQuery(
    'SELECT level FROM users WHERE id = ?',
    [referredId]
  );
  
  if (!userData || userData.length === 0) {
    return 0;
  }
  
  // New user gets 100 tokens for using referral code
  return 100;
}

export async function processReferralReward(referrerId: number, referredId: number): Promise<void> {
  const reward = await calculateReferralReward(referrerId, referredId);
  
  if (reward.totalReward > 0) {
    // Update referrer's balance
    await executeQuery(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [reward.totalReward, referrerId]
    );
    
    // Update referrer's stats
    await executeQuery(
      'UPDATE user_stats SET total_earned = total_earned + ? WHERE user_id = ?',
      [reward.totalReward, referrerId]
    );
    
    // Create notification for referrer
    await executeQuery(
      'INSERT INTO notifications (user_id, message, type, title) VALUES (?, ?, ?, ?)',
      [referrerId, `Earned ${reward.totalReward} tokens for referring a new user!`, 'success', '']
    );
  }
  
  // Bonus for referred user
  const referredBonus = await calculateReferredUserBonus(referredId);
  if (referredBonus > 0) {
    await executeQuery(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [referredBonus, referredId]
    );
  }
}

// Calculate referral commission from friend's earnings
export async function calculateReferralCommission(referrerId: number, friendEarnings: number): Promise<number> {
  const referrerData = await executeQuery(
    'SELECT level, is_premium FROM users WHERE id = ?',
    [referrerId]
  );
  
  if (!referrerData || referrerData.length === 0) {
    return 0;
  }
  
  const referrer = referrerData[0];
  
  // Base commission: 5%
  let commissionRate = 0.05;
  
  // Level bonus: +0.5% per 10 levels
  commissionRate += (Math.floor(referrer.level / 10) * 0.005);
  
  // Premium bonus: double commission rate
  if (referrer.is_premium) {
    commissionRate *= 2;
  }
  
  // Maximum commission: 20%
  commissionRate = Math.min(commissionRate, 0.20);
  
  return Math.floor(friendEarnings * commissionRate);
}