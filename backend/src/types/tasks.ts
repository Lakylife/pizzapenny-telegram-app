// types/tasks.ts
export enum TaskType {
  CLICK = 'click',  // Just click to complete
  SOCIAL_FOLLOW = 'social_follow',  // Follow on social media
  PLAY_GAMES = 'play_games',  // Play X games
  REFERRAL = 'referral',  // Invite X friends
  STAKE_TOKENS = 'stake_tokens',  // Stake X tokens
  FARM_TIME = 'farm_time',  // Farm for X hours
  DAILY_LOGIN = 'daily_login',  // Login for X consecutive days
  REACH_LEVEL = 'reach_level',  // Reach level X
  COLLECT_TOKENS = 'collect_tokens',  // Collect X tokens
}

export interface TaskVerificationData {
  type: TaskType;
  requirement: number;  // Required amount (games, referrals, tokens, etc.)
  targetUrl?: string;  // URL for social tasks
  socialPlatform?: 'twitter' | 'telegram' | 'youtube' | 'discord';
  checkMethod?: 'auto' | 'manual';  // How to verify completion
}

export interface TaskProgress {
  current: number;
  target: number;
  lastUpdated: Date;
}