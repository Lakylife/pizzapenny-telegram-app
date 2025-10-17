// utils/referralTiers.ts
export interface TierInfo {
  level: number;
  name: string;
  commissionRate: number;
  nextTierReferrals: number;
  nextTierLevel: number;
  nextTierXP: number;
}

// Enhanced tier system based on referrals, level, and XP
export function calculateReferralTier(referrals: number, userLevel: number, userXP: number, isPremium: boolean): TierInfo {
  // Tier requirements: [referrals, min_level, min_xp]
  const tierRequirements = [
    { level: 1, name: 'Bronze', referrals: 0, minLevel: 1, minXP: 0, commissionRate: 5 },
    { level: 2, name: 'Silver', referrals: 5, minLevel: 3, minXP: 1000, commissionRate: 7 },
    { level: 3, name: 'Gold', referrals: 15, minLevel: 5, minXP: 5000, commissionRate: 10 },
    { level: 4, name: 'Platinum', referrals: 30, minLevel: 8, minXP: 15000, commissionRate: 12 },
    { level: 5, name: 'Diamond', referrals: 60, minLevel: 12, minXP: 50000, commissionRate: 15 },
    { level: 6, name: 'Elite', referrals: 120, minLevel: 20, minXP: 150000, commissionRate: 20 }
  ];

  // Find the highest tier that user qualifies for
  let currentTier = tierRequirements[0];
  for (const tier of tierRequirements) {
    if (referrals >= tier.referrals && userLevel >= tier.minLevel && userXP >= tier.minXP) {
      currentTier = tier;
    } else {
      break;
    }
  }

  // Premium users get +2% commission bonus
  const finalCommissionRate = currentTier.commissionRate + (isPremium ? 2 : 0);

  // Find next tier
  const nextTierIndex = tierRequirements.findIndex(t => t.level > currentTier.level);
  const nextTier = nextTierIndex >= 0 ? tierRequirements[nextTierIndex] : tierRequirements[tierRequirements.length - 1];

  return {
    level: currentTier.level,
    name: currentTier.name,
    commissionRate: finalCommissionRate,
    nextTierReferrals: nextTier.referrals,
    nextTierLevel: nextTier.minLevel,
    nextTierXP: nextTier.minXP
  };
}