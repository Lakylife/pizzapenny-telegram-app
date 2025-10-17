// services/taskVerificationService.ts
import { PoolConnection } from 'mysql2/promise';
import { executeQuery, getConnection } from '../config/database';

export enum TaskType {
  CLICK = 'click',
  SOCIAL_FOLLOW = 'social_follow',
  PLAY_GAMES = 'play_games',
  REFERRAL = 'referral',
  STAKE_TOKENS = 'stake_tokens',
  FARM_TIME = 'farm_time',
  DAILY_LOGIN = 'daily_login',
  REACH_LEVEL = 'reach_level',
  COLLECT_TOKENS = 'collect_tokens',
  
  // Advanced Gaming Tasks
  PLAY_GAMES_LEVEL = 'play_games_level',
  NIGHT_SESSIONS = 'night_sessions',
  WEEKEND_SESSIONS = 'weekend_sessions',
  SESSION_DURATION = 'session_duration',
  PREMIUM_GAMES = 'premium_games',
  SEASONAL_GAMING = 'seasonal_gaming',
  
  // Farming Tasks
  FARM_CLAIMS = 'farm_claims',
  PREMIUM_FARMING = 'premium_farming',
  SEASONAL_FARMING = 'seasonal_farming',
  
  // Staking Tasks
  STAKE_DURATION = 'stake_duration',
  
  // Referral Advanced Tasks
  ACTIVE_REFERRALS = 'active_referrals',
  REFERRAL_ACTIVITY = 'referral_activity',
  REFERRAL_LEVELS = 'referral_levels',
  REFERRAL_RETENTION = 'referral_retention',
  PREMIUM_REFERRALS = 'premium_referrals',
  FRIEND_ASSISTANCE = 'friend_assistance',
  
  // Blockchain Tasks
  BRIDGE_TRANSACTIONS = 'bridge_transactions',
  BRIDGE_SUCCESS_RATE = 'bridge_success_rate',
  BRIDGE_VOLUME = 'bridge_volume',
  BRIDGE_SINGLE_LARGE = 'bridge_single_large',
  API_USAGE = 'api_usage',
  VALIDATIONS = 'validations',
  NETWORK_CONTRIBUTION = 'network_contribution',
  
  // Combination Tasks
  DAILY_COMBO = 'daily_combo',
  POWER_COMBO = 'power_combo',
  ULTIMATE_COMBO = 'ultimate_combo',
  
  // Time-based Tasks
  MORNING_STREAK = 'morning_streak',
  DAILY_TASK_STREAK = 'daily_task_streak',
  MONTHLY_ACTIVITY = 'monthly_activity',
  
  // Social Tasks
  SOCIAL_SHARES = 'social_shares',
  CONTENT_CREATION = 'content_creation',
  
  // Achievement Tasks
  ACHIEVEMENTS_UNLOCKED = 'achievements_unlocked',
  ACHIEVEMENTS_COMPLETE = 'achievements_complete',
  
  // Economic Tasks
  TOKEN_SAVING = 'token_saving',
  PROFIT_RATIO = 'profit_ratio',
  INVESTMENT_RETURN = 'investment_return',
  
  // Competitive Tasks
  LEADERBOARD_DAILY = 'leaderboard_daily',
  LEADERBOARD_WEEKLY = 'leaderboard_weekly',
  LEADERBOARD_MONTHLY = 'leaderboard_monthly',
  LEADERBOARD_POSITION = 'leaderboard_position',
}

interface TaskRequirements {
  type: TaskType;
  value: number;
  targetUrl?: string;
  socialPlatform?: string;
}

export async function verifyTaskRequirements(userId: number, taskId: number): Promise<{ canComplete: boolean; progress: number; message?: string }> {
  try {
    console.log('Verifying task requirements for user:', userId, 'task:', taskId);
    
    const tasks = await executeQuery(
      'SELECT * FROM tasks WHERE id = ?',
      [taskId]
    );
    
    if (tasks.length === 0) {
      console.log('Task not found:', taskId);
      return { canComplete: false, progress: 0, message: 'Task not found' };
    }
    
    const task = tasks[0];
    console.log('Task details:', { id: task.id, title: task.title });
    
    const taskType = getTaskType(task);
    console.log('Task type determined:', taskType);
    
    switch (taskType.type) {
      case TaskType.CLICK:
        return { canComplete: true, progress: 100 };
      case TaskType.PLAY_GAMES:
        const gamesResult = await verifyGamesPlayed(userId, taskType.value);
        return {
          ...gamesResult,
          message: gamesResult.canComplete ? '' : `Play ${taskType.value} games to complete`
        };
      case TaskType.REFERRAL:
        const referralResult = await verifyReferrals(userId, taskType.value);
        return {
          ...referralResult,
          message: referralResult.canComplete ? '' : `Invite ${taskType.value} friends to complete`
        };
      case TaskType.STAKE_TOKENS:
        const stakeResult = await verifyStakedTokens(userId, taskType.value);
        return {
          ...stakeResult,
          message: stakeResult.canComplete ? '' : `Stake ${taskType.value} tokens to complete`
        };
      case TaskType.FARM_TIME:
        const farmResult = await verifyFarmingTime(userId, taskType.value);
        return {
          ...farmResult,
          message: farmResult.canComplete ? '' : `Farm for ${taskType.value} hours to complete`
        };
      case TaskType.DAILY_LOGIN:
        console.log('Daily login task - allowing manual completion');
        return { 
          canComplete: true, 
          progress: 100,
          message: 'Daily check-in available'
        };
      case TaskType.SOCIAL_FOLLOW:
        return { 
          canComplete: true, 
          progress: 0, 
          message: `Complete the social task` 
        };

      // Advanced Gaming Tasks
      case TaskType.PLAY_GAMES_LEVEL:
        const gamesLevelResult = await verifyGamesPlayedAtLevel(userId, taskType.value);
        return { ...gamesLevelResult, message: gamesLevelResult.canComplete ? '' : `Complete ${taskType.value} gaming sessions at your current level` };
      
      case TaskType.NIGHT_SESSIONS:
        const nightResult = await verifyNightSessions(userId, taskType.value);
        return { ...nightResult, message: nightResult.canComplete ? '' : `Complete ${taskType.value} gaming sessions between 11 PM - 5 AM` };
      
      case TaskType.WEEKEND_SESSIONS:
        const weekendResult = await verifyWeekendSessions(userId, taskType.value);
        return { ...weekendResult, message: weekendResult.canComplete ? '' : `Complete ${taskType.value} gaming sessions on weekends` };

      // Farming Advanced Tasks
      case TaskType.FARM_CLAIMS:
        const farmClaimsResult = await verifyFarmClaims(userId, taskType.value);
        return { ...farmClaimsResult, message: farmClaimsResult.canComplete ? '' : `Make ${taskType.value} farming claims` };

      // Staking Advanced Tasks
      case TaskType.STAKE_DURATION:
        const stakeDurationResult = await verifyStakeDuration(userId, taskType.value);
        return { ...stakeDurationResult, message: stakeDurationResult.canComplete ? '' : `Maintain stake for ${taskType.value} hours` };

      // Referral Advanced Tasks
      case TaskType.ACTIVE_REFERRALS:
        const activeRefResult = await verifyActiveReferrals(userId, taskType.value);
        return { ...activeRefResult, message: activeRefResult.canComplete ? '' : `Have ${taskType.value} active referrals earning tokens` };
      
      case TaskType.REFERRAL_ACTIVITY:
        const refActivityResult = await verifyReferralActivity(userId, taskType.value);
        return { ...refActivityResult, message: refActivityResult.canComplete ? '' : `Have ${taskType.value} referrals complete 5+ tasks each` };

      // Blockchain Tasks
      case TaskType.BRIDGE_TRANSACTIONS:
        const bridgeResult = await verifyBridgeTransactions(userId, taskType.value);
        return { ...bridgeResult, message: bridgeResult.canComplete ? '' : `Complete ${taskType.value} bridge transactions` };
      
      case TaskType.BRIDGE_VOLUME:
        const bridgeVolumeResult = await verifyBridgeVolume(userId, taskType.value);
        return { ...bridgeVolumeResult, message: bridgeVolumeResult.canComplete ? '' : `Bridge ${taskType.value} tokens total` };

      // Achievement Tasks
      case TaskType.ACHIEVEMENTS_UNLOCKED:
        const achievementsResult = await verifyAchievementsUnlocked(userId, taskType.value);
        return { ...achievementsResult, message: achievementsResult.canComplete ? '' : `Unlock ${taskType.value} achievements` };

      // Combination Tasks
      case TaskType.DAILY_COMBO:
        const comboResult = await verifyDailyCombo(userId);
        return { ...comboResult, message: comboResult.canComplete ? '' : `Complete multiple activities in same day` };
      
      case TaskType.POWER_COMBO:
        const powerComboResult = await verifyPowerCombo(userId);
        return { ...powerComboResult, message: powerComboResult.canComplete ? '' : `Complete advanced combination of activities` };

      // Time-based Tasks
      case TaskType.DAILY_TASK_STREAK:
        const streakResult = await verifyDailyTaskStreak(userId, taskType.value);
        return { ...streakResult, message: streakResult.canComplete ? '' : `Complete tasks daily for ${taskType.value} consecutive days` };

      // Competitive Tasks
      case TaskType.LEADERBOARD_DAILY:
        const leaderboardResult = await verifyLeaderboardPosition(userId, 'daily', taskType.value);
        return { ...leaderboardResult, message: leaderboardResult.canComplete ? '' : `Reach top ${taskType.value} on daily leaderboard` };

      default:
        console.log('Unknown task type, allowing completion:', taskType.type);
        return { canComplete: true, progress: 100 };
    }
  } catch (error: any) {
    console.error('Error verifying task requirements:', error);
    const errorMessage = error.message || 'Unknown error';
    return { canComplete: false, progress: 0, message: `Verification failed: ${errorMessage}` };
  }
}

function getTaskType(task: any): TaskRequirements {
  if (task.task_type) {
    return {
      type: task.task_type as TaskType,
      value: task.requirement_value || 1,
      targetUrl: task.target_url,
      socialPlatform: task.social_platform
    };
  }
  
  const title = (task.title || task.name || '').toLowerCase();
  const description = (task.description || '').toLowerCase();
  
  console.log('Analyzing task title:', title);
  
  if (title.includes('play') && title.includes('games')) {
    const match = title.match(/(\d+)/);
    return { type: TaskType.PLAY_GAMES, value: match ? parseInt(match[1]) : 1 };
  }
  
  if (title.includes('invite') || title.includes('referral') || title.includes('friends')) {
    const match = title.match(/(\d+)/);
    return { type: TaskType.REFERRAL, value: match ? parseInt(match[1]) : 1 };
  }
  
  if (title.includes('stake')) {
    const match = title.match(/(\d+)/);
    return { type: TaskType.STAKE_TOKENS, value: match ? parseInt(match[1]) : 1 };
  }
  
  if (title.includes('farm')) {
    const match = title.match(/(\d+)/);
    return { type: TaskType.FARM_TIME, value: match ? parseInt(match[1]) : 1 };
  }
  
  if (title.includes('daily')) {
    return { type: TaskType.DAILY_LOGIN, value: 7 };
  }
  
  if (title.includes('follow') || title.includes('join') || title.includes('subscribe') || title.includes('twitter') || title.includes('telegram') || title.includes('youtube')) {
    if (title.includes('twitter')) {
      return { type: TaskType.SOCIAL_FOLLOW, value: 1, socialPlatform: 'twitter' };
    }
    if (title.includes('telegram')) {
      return { type: TaskType.SOCIAL_FOLLOW, value: 1, socialPlatform: 'telegram' };
    }
    if (title.includes('youtube')) {
      return { type: TaskType.SOCIAL_FOLLOW, value: 1, socialPlatform: 'youtube' };
    }
  }
  
  return { type: TaskType.CLICK, value: 1 };
}

async function verifyGamesPlayed(userId: number, requiredGames: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    console.log('Verifying games played for user:', userId, 'required:', requiredGames);
    
    const result = await executeQuery(
      `SELECT COUNT(*) as games_played 
       FROM game_sessions 
       WHERE user_id = ? 
       AND completed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      [userId]
    );
    
    const gamesPlayed = result[0]?.games_played || 0;
    const progress = Math.min((gamesPlayed / requiredGames) * 100, 100);
    
    console.log('Games played:', gamesPlayed, 'Progress:', progress);
    
    return {
      canComplete: gamesPlayed >= requiredGames,
      progress
    };
  } catch (error: any) {
    console.error('Error in verifyGamesPlayed:', error);
    if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
      console.log('Database structure issue, allowing completion');
      return { canComplete: true, progress: 100 };
    }
    throw error;
  }
}

async function verifyReferrals(userId: number, requiredReferrals: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const userResult = await executeQuery(
      'SELECT referral_code FROM users WHERE id = ?',
      [userId]
    );
    
    if (userResult.length === 0) {
      return { canComplete: false, progress: 0 };
    }
    
    const referralCode = userResult[0].referral_code;
    
    const result = await executeQuery(
      `SELECT COUNT(*) as referral_count 
       FROM users 
       WHERE referred_by = ?`,
      [referralCode]
    );
    
    const referralCount = result[0].referral_count;
    const progress = Math.min((referralCount / requiredReferrals) * 100, 100);
    
    return {
      canComplete: referralCount >= requiredReferrals,
      progress
    };
  } catch (error: any) {
    console.error('Error in verifyReferrals:', error);
    return { canComplete: true, progress: 100 };
  }
}

async function verifyStakedTokens(userId: number, requiredTokens: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COALESCE(SUM(amount), 0) as total_staked 
       FROM stakes 
       WHERE user_id = ? 
       AND is_active = 1`,
      [userId]
    );
    
    const totalStaked = result[0].total_staked;
    const progress = Math.min((totalStaked / requiredTokens) * 100, 100);
    
    return {
      canComplete: totalStaked >= requiredTokens,
      progress
    };
  } catch (error: any) {
    console.error('Error in verifyStakedTokens:', error);
    return { canComplete: true, progress: 100 };
  }
}

async function verifyFarmingTime(userId: number, requiredHours: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COALESCE(SUM(TIMESTAMPDIFF(HOUR, started_at, COALESCE(harvested_at, NOW()))), 0) as total_hours
       FROM farming_sessions 
       WHERE user_id = ?`,
      [userId]
    );
    
    const totalHours = result[0].total_hours;
    const progress = Math.min((totalHours / requiredHours) * 100, 100);
    
    return {
      canComplete: totalHours >= requiredHours,
      progress
    };
  } catch (error: any) {
    console.error('Error in verifyFarmingTime:', error);
    return { canComplete: true, progress: 100 };
  }
}

async function verifyDailyLogins(userId: number, requiredDays: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const gameSessionDays = await executeQuery(
      `SELECT COUNT(DISTINCT DATE(completed_at)) as active_days
       FROM game_sessions
       WHERE user_id = ?
       AND completed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [userId, requiredDays]
    );
    
    const taskDays = await executeQuery(
      `SELECT COUNT(DISTINCT DATE(created_at)) as active_days
       FROM user_tasks
       WHERE user_id = ?
       AND completed = 1
       AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [userId, requiredDays]
    );
    
    const activeDays = Math.max(
      gameSessionDays[0]?.active_days || 0,
      taskDays[0]?.active_days || 0
    );
    
    const progress = Math.min((activeDays / requiredDays) * 100, 100);
    
    return {
      canComplete: activeDays >= requiredDays,
      progress
    };
  } catch (error) {
    console.error('Error in verifyDailyLogins:', error);
    return {
      canComplete: true,
      progress: 0
    };
  }
}

export async function trackDailyPerformance(
  userId: number, 
  tokensEarned: number, 
  xpEarned: number, 
  taskCompleted: boolean = false,
  connection?: PoolConnection
): Promise<void> {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Check if daily_xp_earned column exists in database schema, not with SHOW COLUMNS
    const query = `
      INSERT INTO user_stats (user_id, daily_tokens_earned, daily_tasks_completed, daily_last_updated)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        daily_tokens_earned = daily_tokens_earned + ?,
        daily_tasks_completed = daily_tasks_completed + ?,
        daily_last_updated = ?
    `;
    
    const params = [
      userId, 
      tokensEarned, 
      taskCompleted ? 1 : 0, 
      today, 
      tokensEarned, 
      taskCompleted ? 1 : 0, 
      today
    ];

    // Přidání daily_xp_earned pokud existuje
    try {
      if (connection) {
        await connection.execute(query, params);
        
        // Aktualizace daily_xp_earned v samostatném dotazu, pokud existuje
        try {
          await connection.execute(
            `UPDATE user_stats SET daily_xp_earned = daily_xp_earned + ? 
             WHERE user_id = ?`,
            [xpEarned, userId]
          );
        } catch (xpError) {
          console.warn('Could not update daily_xp_earned, column may not exist:', xpError);
        }
      } else {
        const tempConnection = await getConnection();
        try {
          await tempConnection.execute(query, params);
          
          // Aktualizace daily_xp_earned v samostatném dotazu, pokud existuje
          try {
            await tempConnection.execute(
              `UPDATE user_stats SET daily_xp_earned = daily_xp_earned + ? 
               WHERE user_id = ?`,
              [xpEarned, userId]
            );
          } catch (xpError) {
            console.warn('Could not update daily_xp_earned, column may not exist:', xpError);
          }
        } finally {
          tempConnection.release();
        }
      }
    } catch (error: any) {
      console.error('Error tracking daily performance:', error);
      if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
        console.warn('Skipping daily performance tracking due to missing table or column');
        return;
      }
      throw error;
    }
  } catch (error: any) {
    console.error('Error in trackDailyPerformance:', error);
    // Do not throw here, just log the error
  }
}

// Advanced Gaming Task Verification Functions
async function verifyGamesPlayedAtLevel(userId: number, requiredGames: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const userLevel = await executeQuery('SELECT level FROM users WHERE id = ?', [userId]);
    const currentLevel = userLevel[0]?.level || 1;
    
    const result = await executeQuery(
      `SELECT COUNT(*) as games_count 
       FROM mobile_mining_sessions mms
       JOIN users u ON mms.user_id = u.id
       WHERE mms.user_id = ? AND u.level >= ? AND mms.end_time IS NOT NULL`,
      [userId, currentLevel]
    );
    
    const gamesCount = result[0]?.games_count || 0;
    const progress = Math.min((gamesCount / requiredGames) * 100, 100);
    
    return { canComplete: gamesCount >= requiredGames, progress };
  } catch (error) {
    console.error('Error in verifyGamesPlayedAtLevel:', error);
    return { canComplete: false, progress: 0 };
  }
}

async function verifyNightSessions(userId: number, requiredSessions: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as night_sessions
       FROM mobile_mining_sessions 
       WHERE user_id = ? 
       AND (HOUR(start_time) >= 23 OR HOUR(start_time) <= 5)
       AND end_time IS NOT NULL`,
      [userId]
    );
    
    const sessions = result[0]?.night_sessions || 0;
    const progress = Math.min((sessions / requiredSessions) * 100, 100);
    
    return { canComplete: sessions >= requiredSessions, progress };
  } catch (error) {
    console.error('Error in verifyNightSessions:', error);
    return { canComplete: false, progress: 0 };
  }
}

async function verifyWeekendSessions(userId: number, requiredSessions: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as weekend_sessions
       FROM mobile_mining_sessions 
       WHERE user_id = ? 
       AND WEEKDAY(start_time) IN (5, 6)
       AND end_time IS NOT NULL`,
      [userId]
    );
    
    const sessions = result[0]?.weekend_sessions || 0;
    const progress = Math.min((sessions / requiredSessions) * 100, 100);
    
    return { canComplete: sessions >= requiredSessions, progress };
  } catch (error) {
    console.error('Error in verifyWeekendSessions:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Farming Advanced Verification
async function verifyFarmClaims(userId: number, requiredClaims: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as claims_count
       FROM farming_sessions 
       WHERE user_id = ? AND claimed = TRUE`,
      [userId]
    );
    
    const claims = result[0]?.claims_count || 0;
    const progress = Math.min((claims / requiredClaims) * 100, 100);
    
    return { canComplete: claims >= requiredClaims, progress };
  } catch (error) {
    console.error('Error in verifyFarmClaims:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Staking Advanced Verification
async function verifyStakeDuration(userId: number, requiredHours: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COALESCE(SUM(TIMESTAMPDIFF(HOUR, start_date, COALESCE(end_date, NOW()))), 0) as total_hours
       FROM stakes 
       WHERE user_id = ? AND is_active = TRUE`,
      [userId]
    );
    
    const hours = result[0]?.total_hours || 0;
    const progress = Math.min((hours / requiredHours) * 100, 100);
    
    return { canComplete: hours >= requiredHours, progress };
  } catch (error) {
    console.error('Error in verifyStakeDuration:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Referral Advanced Verification
async function verifyActiveReferrals(userId: number, requiredActive: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as active_referrals
       FROM users 
       WHERE referred_by = ? 
       AND tokens >= 100
       AND last_play_date >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      [userId]
    );
    
    const active = result[0]?.active_referrals || 0;
    const progress = Math.min((active / requiredActive) * 100, 100);
    
    return { canComplete: active >= requiredActive, progress };
  } catch (error) {
    console.error('Error in verifyActiveReferrals:', error);
    return { canComplete: false, progress: 0 };
  }
}

async function verifyReferralActivity(userId: number, requiredActive: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as active_referrals
       FROM users u
       WHERE u.referred_by = ?
       AND (SELECT COUNT(*) FROM user_tasks ut WHERE ut.user_id = u.id AND ut.completed = 1) >= 5`,
      [userId]
    );
    
    const active = result[0]?.active_referrals || 0;
    const progress = Math.min((active / requiredActive) * 100, 100);
    
    return { canComplete: active >= requiredActive, progress };
  } catch (error) {
    console.error('Error in verifyReferralActivity:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Blockchain Verification
async function verifyBridgeTransactions(userId: number, requiredTxns: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as bridge_count
       FROM token_bridge 
       WHERE user_id = ? AND status = 'COMPLETED'`,
      [userId]
    );
    
    const bridges = result[0]?.bridge_count || 0;
    const progress = Math.min((bridges / requiredTxns) * 100, 100);
    
    return { canComplete: bridges >= requiredTxns, progress };
  } catch (error) {
    console.error('Error in verifyBridgeTransactions:', error);
    return { canComplete: false, progress: 0 };
  }
}

async function verifyBridgeVolume(userId: number, requiredVolume: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COALESCE(SUM(pzpny_amount + php_amount), 0) as total_volume
       FROM token_bridge 
       WHERE user_id = ? AND status = 'COMPLETED'`,
      [userId]
    );
    
    const volume = result[0]?.total_volume || 0;
    const progress = Math.min((volume / requiredVolume) * 100, 100);
    
    return { canComplete: volume >= requiredVolume, progress };
  } catch (error) {
    console.error('Error in verifyBridgeVolume:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Achievement Verification
async function verifyAchievementsUnlocked(userId: number, requiredAchievements: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT COUNT(*) as achievements_count
       FROM user_achievements 
       WHERE user_id = ?`,
      [userId]
    );
    
    const achievements = result[0]?.achievements_count || 0;
    const progress = Math.min((achievements / requiredAchievements) * 100, 100);
    
    return { canComplete: achievements >= requiredAchievements, progress };
  } catch (error) {
    console.error('Error in verifyAchievementsUnlocked:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Combination Task Verification
async function verifyDailyCombo(userId: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Check: 10 games + 5 hours farming + 1 referral today
    const [games, farming, referrals] = await Promise.all([
      executeQuery(
        `SELECT COUNT(*) as count FROM mobile_mining_sessions 
         WHERE user_id = ? AND DATE(start_time) = ? AND end_time IS NOT NULL`,
        [userId, today]
      ),
      executeQuery(
        `SELECT COALESCE(SUM(TIMESTAMPDIFF(HOUR, started_at, COALESCE(harvested_at, NOW()))), 0) as hours
         FROM farming_sessions WHERE user_id = ? AND DATE(started_at) = ?`,
        [userId, today]
      ),
      executeQuery(
        `SELECT COUNT(*) as count FROM users 
         WHERE referred_by = ? AND DATE(created_at) = ?`,
        [userId, today]
      )
    ]);
    
    const gamesCount = games[0]?.count || 0;
    const farmingHours = farming[0]?.hours || 0;
    const referralCount = referrals[0]?.count || 0;
    
    const completed = gamesCount >= 10 && farmingHours >= 5 && referralCount >= 1;
    const progress = ((gamesCount >= 10 ? 33 : 0) + (farmingHours >= 5 ? 33 : 0) + (referralCount >= 1 ? 34 : 0));
    
    return { canComplete: completed, progress };
  } catch (error) {
    console.error('Error in verifyDailyCombo:', error);
    return { canComplete: false, progress: 0 };
  }
}

async function verifyPowerCombo(userId: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    // Check: 25 games + 10 hours farming + stake 1000 tokens + 3 referrals
    const [games, farming, stakes, referrals] = await Promise.all([
      executeQuery(
        `SELECT COUNT(*) as count FROM mobile_mining_sessions 
         WHERE user_id = ? AND end_time IS NOT NULL`,
        [userId]
      ),
      executeQuery(
        `SELECT COALESCE(SUM(TIMESTAMPDIFF(HOUR, started_at, COALESCE(harvested_at, NOW()))), 0) as hours
         FROM farming_sessions WHERE user_id = ?`,
        [userId]
      ),
      executeQuery(
        `SELECT COALESCE(SUM(amount), 0) as total_staked
         FROM stakes WHERE user_id = ? AND is_active = TRUE`,
        [userId]
      ),
      executeQuery(
        `SELECT COUNT(*) as count FROM users WHERE referred_by = ?`,
        [userId]
      )
    ]);
    
    const gamesCount = games[0]?.count || 0;
    const farmingHours = farming[0]?.hours || 0;
    const stakedAmount = stakes[0]?.total_staked || 0;
    const referralCount = referrals[0]?.count || 0;
    
    const completed = gamesCount >= 25 && farmingHours >= 10 && stakedAmount >= 1000 && referralCount >= 3;
    const progress = (
      (gamesCount >= 25 ? 25 : 0) + 
      (farmingHours >= 10 ? 25 : 0) + 
      (stakedAmount >= 1000 ? 25 : 0) + 
      (referralCount >= 3 ? 25 : 0)
    );
    
    return { canComplete: completed, progress };
  } catch (error) {
    console.error('Error in verifyPowerCombo:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Time-based Verification
async function verifyDailyTaskStreak(userId: number, requiredDays: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    const result = await executeQuery(
      `SELECT consecutive_days FROM users WHERE id = ?`,
      [userId]
    );
    
    const streak = result[0]?.consecutive_days || 0;
    const progress = Math.min((streak / requiredDays) * 100, 100);
    
    return { canComplete: streak >= requiredDays, progress };
  } catch (error) {
    console.error('Error in verifyDailyTaskStreak:', error);
    return { canComplete: false, progress: 0 };
  }
}

// Competitive Verification
async function verifyLeaderboardPosition(userId: number, period: string, targetPosition: number): Promise<{ canComplete: boolean; progress: number }> {
  try {
    // This is a simplified implementation - you'd need actual leaderboard logic
    const result = await executeQuery(
      `SELECT 
         (SELECT COUNT(*) + 1 FROM users u2 WHERE u2.tokens > u1.tokens) as position
       FROM users u1 WHERE u1.id = ?`,
      [userId]
    );
    
    const currentPosition = result[0]?.position || 999;
    const achieved = currentPosition <= targetPosition;
    const progress = achieved ? 100 : Math.max(0, 100 - (currentPosition - targetPosition) * 10);
    
    return { canComplete: achieved, progress };
  } catch (error) {
    console.error('Error in verifyLeaderboardPosition:', error);
    return { canComplete: false, progress: 0 };
  }
}