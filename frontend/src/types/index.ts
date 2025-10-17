export interface User {
  id: number;
  telegram_id: string;
  username: string;
  avatar: string;
  tokens: number;
  level: number;
  experience: number;
  is_premium: boolean;
  has_wallet_access?: boolean;
  premium_expires_at: string | null;
  wallet_address: string | null;
  referral_code: string;
  referred_by: number | null;
  created_at: string;
  updated_at: string;
  last_sync_at: string;
  timezone?: string;
  rank?: number;
  daily_streak?: number;
  achievements_count?: number;
  total_achievements?: number;
  username_reminder_sent?: boolean;
  username_deadline?: string | null;
  deletion_scheduled?: boolean;
}

export interface UserStats {
  total_earned: number;
  total_staked: number;
  farming_hours: number;
  tasks_completed: number;
  games_won: number;
  achievements_unlocked: number;
  daily_tokens_earned: number;
}

export interface FarmingSession {
  id: number;
  user_id: number;
  start_time: string;
  end_time: string | null;
  tokens_earned: number;
  is_active: boolean;
  premium_multiplier: number;
}

export interface Stake {
  id: number;
  user_id: number;
  amount: number;
  period_months: number;
  apy: number;
  start_date: string;
  end_date: string;
  rewards_earned: number;
  is_active: boolean;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  reward: number;
  category: 'social' | 'game' | 'referral' | 'daily' | 'staking' | 'farming';
  icon: string;
  maxProgress: number;
  progress?: number;
  completed?: boolean;
}

export interface Achievement {
  id: number;
  name: string;
  description: string;
  icon: string;
  requirement_value: number;
  requirement_type: string;
  unlocked?: boolean;
  unlocked_at?: string;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: number;
  username: string;
  avatar: string;
  tokens: number;
  level: number;
  daily_earnings: number;
  badge: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}

export interface Friend {
  id: number;
  user_id: number;
  username: string;
  avatar: string;
  tokens: number;
  level: number;
  daily_earnings: number;
  status: 'online' | 'offline' | 'farming' | 'unknown';
  is_active_farmer: boolean;
}

export interface Notification {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
}

export interface Game {
  id: number;
  name: string;
  description: string;
  icon: string;
  is_active: boolean;
}

export interface GameSession {
  id: number;
  user_id: number;
  game_id: number;
  score: number;
  tokens_earned: number;
  duration_seconds: number;
  completed_at: string;
}

export interface TokenStats {
  total_supply: number;
  community_mined: number;
  free_distributed: number;
  staking_pool: number;
  team_advisors: number;
  liquidity_pool: number;
  burned: number;
}

export interface MiningStats {
  id: number;
  total_mined: number;
  mining_difficulty: number;
  mining_reward: number;
  active_miners: number;
  last_block_time: string;
  hashrate: number;
}

export interface OfflineCache {
  cache_key: string;
  cache_data: any;
  expires_at: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

// Telegram WebApp types
declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      is_bot: boolean;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    start_param?: string;
  };
  ready: () => void;
  close: () => void;
  colorScheme: 'light' | 'dark';
  viewportHeight: number;
  viewportStableHeight: number;
  isExpanded: boolean;
  platform?: string; // Platform detection property
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
  };
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    setText: (text: string) => void;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    onClick: (callback: () => void) => void;
  };
  HapticFeedback: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setBottomBarColor: (color: string) => void;
  enableClosingConfirmation: () => void;
  disableVerticalSwipes: () => void;
  expand: () => void;
  showAlert: (message: string, callback?: () => void) => void;
  showConfirm: (message: string, callback?: (result: boolean) => void) => void;
  showPopup: (params: {
    title?: string;
    message: string;
    buttons?: Array<{
      id?: string;
      type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
      text?: string;
    }>;
  }, callback?: (buttonId: string) => void) => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  openTelegramLink: (url: string) => void;
  switchInlineQuery: (query: string, chatTypes?: string[]) => void;
  isVersionAtLeast: (version: string) => boolean;
  onEvent: (event: string, callback: () => void) => void;
  offEvent: (event: string, callback: () => void) => void;
}