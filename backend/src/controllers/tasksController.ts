import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { notificationService } from '../services/notificationService';
import { verifyTaskRequirements, trackDailyPerformance } from '../services/taskVerificationService';
import { processReferralCommissionForUser } from '../services/processReferralCommissions';
import { broadcastDailyStatsUpdate } from '../services/socketService';
import { updateUserLevel } from '../services/levelRewardsService';

// Map task_type to frontend categories
function mapTaskTypeToCategory(taskType: string): string {
  switch (taskType) {
    case 'telegram_channel':
    case 'twitter_follow':
    case 'social_follow':
    case 'social_share':
    case 'social_complete':
    case 'weekly_social':
    case 'social_influence':
      return 'social';
    
    case 'play_games':
    case 'game_score':
    case 'play_games_daily':
    case 'daily_gaming':
    case 'win_streak':
      return 'game';
    
    case 'invite_friends':
    case 'active_referrals':
    case 'help_friends':
      return 'referral';
    
    case 'stake_tokens':
    case 'stake_duration':
    case 'connect_wallet':
    case 'make_transactions':
      return 'staking';
    
    case 'start_farming':
    case 'complete_cycles':
    case 'daily_farming':
    case 'early_farming':
    case 'early_farming_streak':
      return 'farming';
    
    case 'click':
    case 'daily_login':
    case 'daily_check':
    case 'login_streak':
    case 'become_premium':
    case 'speed_complete':
    case 'reach_level':
    case 'complete_tasks':
    case 'ultimate_master':
    case 'custom':
    default:
      return 'daily';
  }
}

// Progressive unlock system: Calculate how many tasks should be available based on time since daily reset
function calculateUnlockedTasksCount(userLevel: number, isPremium: boolean): number {
  // Get current time and calculate daily reset time (6:00 AM UTC)
  const now = new Date();
  const today = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 6, 0, 0); // 6:00 AM UTC
  if (now < today) {
    today.setUTCDate(today.getUTCDate() - 1); // If it's before 6 AM, use yesterday's reset
  }
  
  const timeSinceReset = now.getTime() - today.getTime();
  const hoursSinceReset = timeSinceReset / (1000 * 60 * 60);
  
  console.log(`[TASKS TIME] Hours since daily reset: ${hoursSinceReset.toFixed(2)}`);
  
  // Base unlock schedule (regular users)
  let baseUnlockRate = 1; // 1 task per hour
  let baseStartTasks = 3; // Start with 3 tasks
  
  // Premium bonuses
  if (isPremium) {
    baseUnlockRate = 2; // Premium: 2 tasks per hour
    baseStartTasks = 5; // Premium starts with 5 tasks
  }
  
  // Level bonuses  
  const levelMultiplier = 1 + (userLevel - 1) * 0.1; // +10% per level above 1
  const effectiveUnlockRate = baseUnlockRate * levelMultiplier;
  
  // Calculate unlocked tasks
  const timeBasedTasks = Math.floor(hoursSinceReset * effectiveUnlockRate);
  const totalUnlocked = baseStartTasks + timeBasedTasks;
  
  // Maximum 25 tasks unlocked at once
  const maxTasks = Math.min(totalUnlocked, 25);
  
  console.log(`[TASKS TIME] User level ${userLevel}, Premium: ${isPremium}`);
  console.log(`[TASKS TIME] Base start: ${baseStartTasks}, Rate: ${effectiveUnlockRate.toFixed(2)}/h, Time-based: ${timeBasedTasks}, Total: ${maxTasks}`);
  
  return maxTasks;
}

export async function getTasks(req: AuthRequest, res: Response) {
  try {
    const userId = req.user.id;
    
    // Get user's current level and premium status
    const userInfo = await executeQuery(
      'SELECT level, is_premium FROM users WHERE id = ?',
      [userId]
    ) as any[];
    
    const userLevel = userInfo[0]?.level || 1;
    const isPremium = userInfo[0]?.is_premium || false;
    
    // Get count of completed tasks for progress tracking
    const completedTasksCount = await executeQuery(
      'SELECT COUNT(*) as completed_count FROM user_tasks WHERE user_id = ? AND completed = 1',
      [userId]
    ) as any[];
    
    const tasksCompleted = completedTasksCount[0]?.completed_count || 0;
    
    // Calculate how many tasks should be unlocked based on daily reset time
    const maxUnlockedTasks = calculateUnlockedTasksCount(userLevel, isPremium);
    
    console.log(`[TASKS PROGRESSIVE] User ${userId}: Level ${userLevel}, Premium ${isPremium}, Completed ${tasksCompleted}, Unlocking ${maxUnlockedTasks} tasks`);
    
    const columns = await executeQuery(
      `SHOW COLUMNS FROM tasks WHERE Field = 'position'`
    ) as any;
    
    const hasPositionColumn = columns.length > 0;
    const orderBy = hasPositionColumn ? 't.position, t.required_level, t.id' : 't.required_level, t.id';
    
    // Get all available tasks first (level-filtered)
    const allTasks = await executeQuery(
      `SELECT t.*, 
              COALESCE(ut.completed, 0) as isCompleted,
              COALESCE(ut.progress, 0) as progress,
              CASE WHEN ut.completed = 1 THEN 1 ELSE 0 END as sort_completed
       FROM tasks t
       LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = ?
       WHERE t.is_active = 1 AND (t.required_level IS NULL OR t.required_level <= ?)
       ORDER BY sort_completed ASC, ${orderBy}`,
      [userId, userLevel]
    );
    
    // Apply progressive unlocking: show completed tasks + limited number of new tasks
    const completedTasks = allTasks.filter(task => task.isCompleted);
    const incompleteTasks = allTasks.filter(task => !task.isCompleted);
    const newTasksToShow = incompleteTasks.slice(0, Math.max(0, maxUnlockedTasks - completedTasks.length));
    
    const tasks = [...completedTasks, ...newTasksToShow];
    
    console.log(`[TASKS PROGRESSIVE] Showing ${completedTasks.length} completed + ${newTasksToShow.length} new = ${tasks.length} total tasks`);
    
    console.log('Tasks from DB:', tasks);

    const formattedTasks = tasks.map(task => {
      console.log('Task ID:', task.id, 'completed status:', task.isCompleted);
      
      let taskType = task.task_type || 'click';
      let targetUrl = task.verification_url || '';
      let socialPlatform = task.social_platform || '';
      
      if (!task.task_type) {
        const title = (task.title || '').toLowerCase();
        if (title.includes('telegram')) {
          taskType = 'social_follow';
          targetUrl = 'https://t.me/pizzapenny';
          socialPlatform = 'telegram';
        } else if (title.includes('twitter') || title.includes('x.com')) {
          taskType = 'social_follow';
          targetUrl = 'https://x.com/pizzapennyeth';
          socialPlatform = 'twitter';
        } else if (title.includes('youtube')) {
          taskType = 'social_follow';
          targetUrl = 'https://youtube.com/@pizzapenny';
          socialPlatform = 'youtube';
        } else if (title.includes('play') && title.includes('games')) {
          taskType = 'play_games';
        } else if (title.includes('invite') || title.includes('friends')) {
          taskType = 'referral';
        } else if (title.includes('stake')) {
          taskType = 'stake_tokens';
        } else if (title.includes('farm')) {
          taskType = 'farm_time';
        } else if (title.includes('daily')) {
          taskType = 'daily_login';
        }
      }
      
      // Set social platform based on task_type and verification_url
      if (taskType === 'twitter_follow' || targetUrl.includes('x.com') || targetUrl.includes('twitter.com')) {
        socialPlatform = 'twitter';
      } else if (taskType === 'telegram_channel' || targetUrl.includes('t.me')) {
        socialPlatform = 'telegram';
      } else if (targetUrl.includes('youtube.com')) {
        socialPlatform = 'youtube';
      } else if (targetUrl.includes('medium.com')) {
        socialPlatform = 'medium';
      } else if (targetUrl.includes('binance.com')) {
        socialPlatform = 'binance';
      }
      
      return {
        id: task.id,
        title: task.title,
        description: task.description || 'Complete this task to earn rewards',
        reward: task.reward_tokens || task.reward,
        category: mapTaskTypeToCategory(taskType),
        completed: Boolean(task.isCompleted),
        progress: task.progress || 0,
        max_progress: task.max_progress || task.requirement_value || 1,
        icon: task.icon || 'star',
        xp_reward: task.reward_experience || Math.floor((task.reward_tokens || task.reward) / 10),
        token_reward: task.reward_tokens || task.reward,
        task_type: taskType,
        target_url: targetUrl,
        social_platform: socialPlatform,
        required_level: task.required_level || 1,
        difficulty: task.difficulty || 'Easy',
        repeatable: Boolean(task.repeatable)
      };
    });

    // Calculate time-based unlock info
    const now = new Date();
    const today = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 6, 0, 0);
    if (now < today) {
      today.setUTCDate(today.getUTCDate() - 1);
    }
    
    const timeSinceReset = now.getTime() - today.getTime();
    const hoursSinceReset = timeSinceReset / (1000 * 60 * 60);
    const nextResetTime = today.getTime() + (24 * 60 * 60 * 1000); // Next day 6:00 AM
    const hoursUntilReset = (nextResetTime - now.getTime()) / (1000 * 60 * 60);
    
    // Calculate unlock rate
    const baseRate = isPremium ? 2 : 1;
    const levelMultiplier = 1 + (userLevel - 1) * 0.1;
    const effectiveRate = baseRate * levelMultiplier;
    
    const response = {
      tasks: formattedTasks,
      progress_info: {
        tasks_completed: tasksCompleted,
        tasks_unlocked: maxUnlockedTasks,
        user_level: userLevel,
        is_premium: isPremium,
        hours_since_reset: Math.round(hoursSinceReset * 100) / 100,
        hours_until_reset: Math.round(hoursUntilReset * 100) / 100,
        unlock_rate_per_hour: Math.round(effectiveRate * 100) / 100,
        next_reset_utc: new Date(nextResetTime).toISOString(),
        unlock_message: isPremium 
          ? `Premium: ${effectiveRate.toFixed(1)} tasks/hour unlock rate (Level ${userLevel} bonus)`
          : `${effectiveRate.toFixed(1)} tasks/hour unlock rate (Level ${userLevel}). Reset in ${Math.round(hoursUntilReset)}h`
      }
    };

    res.json(response);
  } catch (error) {
    console.error('Error getting tasks:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getUserTasks(req: AuthRequest, res: Response) {
  try {
    const userId = req.user.id;
    
    const tasks = await executeQuery(
      `SELECT t.*, 
              COALESCE(ut.progress, 0) as progress, 
              COALESCE(ut.completed, 0) as completed,
              ut.completed_at
       FROM tasks t
       LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = ?
       WHERE t.is_active = 1`,
      [userId]
    ) as any[];

    // Map tasks with proper categories
    const mappedTasks = tasks.map(task => ({
      ...task,
      category: mapTaskTypeToCategory(task.task_type || 'click')
    }));

    res.json({
      success: true,
      data: mappedTasks
    });
  } catch (error) {
    console.error('Error getting user tasks:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function completeTask(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  const maxRetries = 3; // Sníženo z 5
  let retries = 0;

  const startTime = Date.now(); // Přidáno logování času

  while (retries < maxRetries) {
    try {
      const userId = req.user.id;
      const taskId = parseInt(req.params.taskId as string);
      
      console.log('Completing task:', { userId, taskId, params: req.params });

      if (!taskId || isNaN(taskId)) {
        console.log('Invalid task ID:', req.params.taskId);
        return res.status(400).json({ 
          success: false, 
          message: 'Invalid task ID' 
        });
      }

      await connection.execute('SET SESSION innodb_lock_wait_timeout = 30'); // Sníženo z 50
      await connection.beginTransaction();

      const tasks = await connection.execute(
        'SELECT * FROM tasks WHERE id = ? AND is_active = 1', // Odebráno FOR UPDATE
        [taskId]
      );

      console.log('Task query result:', tasks);

      if (!tasks || (tasks[0] as any).length === 0) {
        console.log('Task not found:', taskId);
        await connection.rollback();
        return res.status(404).json({ 
          success: false, 
          message: 'Task not found' 
        });
      }

      const task = (tasks[0] as any)[0];
      console.log('Task found:', task);
      
      const verification = await verifyTaskRequirements(userId, taskId);
      console.log('Task verification:', verification);
      
      if (!verification.canComplete) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: verification.message || 'Task requirements not met',
          progress: verification.progress
        });
      }

      const userTasks = await connection.execute(
        'SELECT * FROM user_tasks WHERE user_id = ? AND task_id = ? FOR UPDATE',
        [userId, taskId]
      );

      let userTask = null;
      if ((userTasks[0] as any).length > 0) {
        userTask = (userTasks[0] as any)[0];
      }

      if (userTask && userTask.completed) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'Task already completed' 
        });
      }

      const users = await connection.execute(
        'SELECT is_premium FROM users WHERE id = ? FOR UPDATE',
        [userId]
      );

      const user = (users[0] as any)[0];
      const isPremium = Boolean(user.is_premium);
      const rewardWithBonus = isPremium ? Math.floor(task.reward * 1.33) : task.reward;
      const experience = Math.floor(rewardWithBonus / 10);

      await connection.execute(
        'UPDATE users SET tokens = tokens + ?, experience = experience + ? WHERE id = ?',
        [rewardWithBonus, experience, userId]
      );

      // Update user level based on new XP
      try {
        const levelResult = await updateUserLevel(userId, connection);
        if (levelResult.levelChanged) {
          console.log(`[TASK COMPLETION] User ${userId} leveled up from ${levelResult.oldLevel} to ${levelResult.newLevel}`);
        }
      } catch (error) {
        console.warn(`Could not update user level for user ${userId}, but task was completed:`, error);
      }

      if (userTask) {
        await connection.execute(
          'UPDATE user_tasks SET completed = 1, completed_at = NOW() WHERE user_id = ? AND task_id = ?',
          [userId, taskId]
        );
      } else {
        await connection.execute(
          'INSERT INTO user_tasks (user_id, task_id, completed, completed_at, progress) VALUES (?, ?, 1, NOW(), ?)',
          [userId, taskId, task.max_progress || 1]
        );
      }

      await connection.execute(
        'INSERT INTO user_stats (user_id, tasks_completed, total_earned) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE tasks_completed = tasks_completed + 1, total_earned = total_earned + ?',
        [userId, rewardWithBonus, rewardWithBonus]
      );

      await notificationService.create(
        userId,
        `✅ Task Complete: "${task.title}" - Earned ${rewardWithBonus} PZPNY tokens!`,
        'success'
      );

      await trackDailyPerformance(userId, rewardWithBonus, experience, true, connection);

      await connection.commit();

      await processReferralCommissionForUser(userId, rewardWithBonus);

      console.log(`Task ${taskId} completed in ${Date.now() - startTime} ms`); // Přidáno logování času

      // Emit real-time stats update
      broadcastDailyStatsUpdate(userId);

      res.json({
        success: true,
        reward: rewardWithBonus,
        experience: experience,
        data: {
          reward: rewardWithBonus,
          experience: experience
        }
      });
      return;
    } catch (error: any) {
      await connection.rollback();
      console.error('Error completing task:', error);
      if (error.code === 'ER_LOCK_WAIT_TIMEOUT' && retries < maxRetries - 1) {
        console.log(`Retrying transaction, attempt ${retries + 2}/${maxRetries}`);
        retries++;
        await new Promise(resolve => setTimeout(resolve, 500)); // Zkráceno na 500 ms
        continue;
      }
      if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
        res.status(503).json({ success: false, message: 'Database busy, please try again later' });
      } else {
        res.status(500).json({ success: false, message: 'Internal server error' });
      }
      return;
    } finally {
      connection.release();
    }
  }
}

export async function increaseTaskProgress(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { taskId, progress = 1 } = req.body;
    
    if (!taskId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Task ID required' 
      });
    }

    await connection.beginTransaction();

    const tasks = await connection.execute(
      'SELECT * FROM tasks WHERE id = ? AND is_active = 1',
      [taskId]
    );

    console.log('Task query result:', tasks);

    if (!tasks || (tasks[0] as any).length === 0) {
      console.log('Task not found:', taskId);
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Task not found' 
      });
    }

    const task = (tasks[0] as any)[0];
    console.log('Task found:', task);
    
    if (!task.max_progress || task.max_progress <= 1) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Task does not have progress tracking' 
      });
    }

    const userTasks = await connection.execute(
      'SELECT * FROM user_tasks WHERE user_id = ? AND task_id = ? FOR UPDATE',
      [userId, taskId]
    );

    let currentProgress = 0;
    let userTaskExists = false;

    if ((userTasks[0] as any).length > 0) {
      const userTask = (userTasks[0] as any)[0];
      currentProgress = userTask.progress;
      userTaskExists = true;
      
      if (userTask.completed) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'Task already completed' 
        });
      }
    }

    const newProgress = Math.min(currentProgress + progress, task.max_progress);

    if (userTaskExists) {
      await connection.execute(
        'UPDATE user_tasks SET progress = ? WHERE user_id = ? AND task_id = ?',
        [newProgress, userId, taskId]
      );
    } else {
      await connection.execute(
        'INSERT INTO user_tasks (user_id, task_id, progress, completed) VALUES (?, ?, ?, 0)',
        [userId, taskId, newProgress]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      data: {
        progress: newProgress,
        max_progress: task.max_progress,
        completed: newProgress >= task.max_progress
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error increasing task progress:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

async function checkTaskAchievements(connection: any, userId: number) {
  try {
    const stats = await connection.execute(
      'SELECT tasks_completed FROM user_stats WHERE user_id = ?',
      [userId]
    );
    
    const tasksCompleted = (stats[0] as any)[0]?.tasks_completed || 0;
    
    const achievements = [
      { tasks: 1, achievement_id: 1, name: 'First Steps' }
    ];
    
    for (const achievement of achievements) {
      if (tasksCompleted >= achievement.tasks) {
        const existing = await connection.execute(
          'SELECT * FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
          [userId, achievement.achievement_id]
        );
        
        if ((existing[0] as any).length === 0) {
          await connection.execute(
            'INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
            [userId, achievement.achievement_id]
          );
          
          await createNotification(
            userId,
            `Achievement unlocked: ${achievement.name}!`,
            'success'
          );
        }
      }
    }
  } catch (error) {
    console.error('Error checking task achievements:', error);
  }
}

export async function verifyTask(req: AuthRequest, res: Response) {
  try {
    const userId = req.user.id;
    const taskId = parseInt(req.params.taskId as string);
    
    console.log('Verifying task:', taskId, 'for user:', userId);
    
    if (!taskId) {
      return res.status(400).json({ success: false, message: 'Invalid task ID' });
    }
    
    const tasks = await executeQuery(
      'SELECT * FROM tasks WHERE id = ? AND is_active = 1',
      [taskId]
    );
    
    if (tasks.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    
    const task = tasks[0];
    
    const existingCompletion = await executeQuery(
      'SELECT * FROM user_tasks WHERE user_id = ? AND task_id = ? AND completed = 1',
      [userId, taskId]
    );
    
    if (existingCompletion.length > 0) {
      return res.json({ 
        success: true, 
        verified: true, 
        message: 'Task already completed' 
      });
    }
    
    let verified = false;
    
    // Tasky s quick-check jsou okamžitě ověřené
    if (task.verification_url === 'internal://quick-check') {
      verified = true;
      console.log('Quick-check task verified instantly');
    }
    // Social tasky mají 20s delay pro dokončení úkolu
    else if (task.task_type === 'social_follow' || task.task_type === 'twitter_follow' || task.task_type === 'telegram_channel') {
      console.log('Social task verification - waiting 20 seconds...');
      await new Promise(resolve => setTimeout(resolve, 20000)); // 20 sekund delay
      verified = true; // Po čekání je ověřeno
      console.log('Social task verification completed after 20s delay');
    } 
    else {
      verified = true;
    }
    
    res.json({
      success: true,
      verified,
      message: verified ? 'Task verified successfully' : 'Task requirements not met'
    });
  } catch (error) {
    console.error('Error verifying task:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}