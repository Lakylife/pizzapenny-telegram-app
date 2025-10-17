// Level bonus configuration
// Each level has specific bonuses for earning, APY, and farming

export interface LevelBonus {
  level: number;
  earningBonus: number; // Bonus % for game earnings
  apyBonus: number;     // Bonus % for staking APY
  farmingBonus: number; // Bonus % for farming rewards
}

// Level bonuses configuration
export const LEVEL_BONUSES: LevelBonus[] = [
  { level: 1, earningBonus: 0, apyBonus: 0, farmingBonus: 0 },
  { level: 2, earningBonus: 2, apyBonus: 2, farmingBonus: 3 },
  { level: 3, earningBonus: 4, apyBonus: 4, farmingBonus: 6 },
  { level: 4, earningBonus: 6, apyBonus: 6, farmingBonus: 9 },
  { level: 5, earningBonus: 9, apyBonus: 9, farmingBonus: 13.5 },
  { level: 6, earningBonus: 12, apyBonus: 12, farmingBonus: 18 },
  { level: 7, earningBonus: 15, apyBonus: 15, farmingBonus: 22.5 },
  { level: 8, earningBonus: 18, apyBonus: 18, farmingBonus: 27 },
  { level: 9, earningBonus: 21, apyBonus: 21, farmingBonus: 31.5 },
  { level: 10, earningBonus: 25, apyBonus: 25, farmingBonus: 37.5 },
  { level: 11, earningBonus: 28, apyBonus: 28, farmingBonus: 42 },
  { level: 12, earningBonus: 31, apyBonus: 31, farmingBonus: 46.5 },
  { level: 13, earningBonus: 34, apyBonus: 34, farmingBonus: 51 },
  { level: 14, earningBonus: 37, apyBonus: 37, farmingBonus: 55.5 },
  { level: 15, earningBonus: 40, apyBonus: 40, farmingBonus: 60 },
  { level: 16, earningBonus: 43, apyBonus: 43, farmingBonus: 64.5 },
  { level: 17, earningBonus: 46, apyBonus: 46, farmingBonus: 69 },
  { level: 18, earningBonus: 49, apyBonus: 49, farmingBonus: 73.5 },
  { level: 19, earningBonus: 52, apyBonus: 52, farmingBonus: 78 },
  { level: 20, earningBonus: 55, apyBonus: 55, farmingBonus: 82.5 },
  // Levels 21+ get maximum bonuses
  { level: 21, earningBonus: 60, apyBonus: 60, farmingBonus: 90 },
];

// Get level bonus for a specific level
export function getLevelBonus(level: number): LevelBonus {
  // Find the bonus for the specific level
  const bonus = LEVEL_BONUSES.find(b => b.level === level);
  
  // If level is higher than defined, use the last (maximum) bonus
  if (!bonus && level > 21) {
    return LEVEL_BONUSES[LEVEL_BONUSES.length - 1];
  }
  
  // Default to level 1 (no bonus) if not found
  return bonus || LEVEL_BONUSES[0];
}

// Convert bonus percentage to multiplier (e.g., 18% -> 1.18)
export function getBonusMultiplier(bonusPercentage: number): number {
  return 1 + (bonusPercentage / 100);
}