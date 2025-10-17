// controllers/activityController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery } from '../config/database';

export async function getActivity(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    
    // Try to get activities directly from user_activity table first
    let activities = await executeQuery(
      `SELECT id, user_id, type as activity_type, description, amount, is_xp, timestamp
       FROM user_activity 
       WHERE user_id = ? 
       ORDER BY timestamp DESC 
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );
    
    // If no activities found in user_activity, try to populate it from other sources
    if (activities.length === 0 && offset === 0) {
      console.log('No activities found in user_activity, populating from other sources...');
      
      const activitiesFromOtherSources: any[] = [];
      
      // Get data from farming_sessions (claimed sessions)
      try {
        const farmingQuery = `
          SELECT 
            id, 
            user_id, 
            tokens_earned as amount, 
            'farming' as type,
            'Claimed farming rewards' as description,
            0 as is_xp,
            COALESCE(claimed_at, end_time) as timestamp 
          FROM farming_sessions 
          WHERE user_id = ? AND claimed = 1 
          ORDER BY COALESCE(claimed_at, end_time) DESC
        `;
        const farmingSessions = await executeQuery(farmingQuery, [userId]);
        activitiesFromOtherSources.push(...farmingSessions);
        console.log(`Added ${farmingSessions.length} farming sessions`);
        
        // Store these in user_activity table using batch insert
        if (farmingSessions.length > 0) {
          try {
            const values = farmingSessions.map(session => [
              session.user_id, 
              session.type, 
              session.description, 
              session.amount, 
              session.is_xp, 
              session.timestamp
            ]);
            
            const placeholders = values.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
            const flatValues = values.flat();
            
            await executeQuery(`
              INSERT INTO user_activity (user_id, type, description, amount, is_xp, timestamp)
              VALUES ${placeholders}
              ON DUPLICATE KEY UPDATE amount = amount
            `, flatValues);
            
            console.log(`Batch inserted ${farmingSessions.length} farming sessions to user_activity`);
          } catch (err) {
            console.error('Error batch inserting farming sessions:', err);
          }
        }
      } catch (error) {
        console.error('Error fetching farming claims:', error);
      }
      
      // Get data from user_tasks
      try {
        const tasksQuery = `
          SELECT 
            ut.id, 
            ut.user_id, 
            t.reward as amount, 
            'task' as type,
            CONCAT('Completed task: ', t.title) as description,
            0 as is_xp,
            ut.completed_at as timestamp 
          FROM user_tasks ut
          JOIN tasks t ON ut.task_id = t.id
          WHERE ut.user_id = ? AND ut.completed = 1 
          ORDER BY ut.completed_at DESC
        `;
        const completedTasks = await executeQuery(tasksQuery, [userId]);
        activitiesFromOtherSources.push(...completedTasks);
        console.log(`Added ${completedTasks.length} completed tasks`);
        
        // Store these in user_activity table using batch insert
        if (completedTasks.length > 0) {
          try {
            const values = completedTasks.map(task => [
              task.user_id, 
              task.type, 
              task.description, 
              task.amount, 
              task.is_xp, 
              task.timestamp
            ]);
            
            const placeholders = values.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
            const flatValues = values.flat();
            
            await executeQuery(`
              INSERT INTO user_activity (user_id, type, description, amount, is_xp, timestamp)
              VALUES ${placeholders}
              ON DUPLICATE KEY UPDATE amount = amount
            `, flatValues);
            
            console.log(`Batch inserted ${completedTasks.length} tasks to user_activity`);
          } catch (err) {
            console.error('Error batch inserting tasks:', err);
          }
        }
      } catch (error) {
        console.error('Error fetching completed tasks:', error);
      }
      
      // Get data from user_achievements
      try {
        const achievementsQuery = `
          SELECT 
            ua.id, 
            ua.user_id, 
            a.reward_tokens as amount, 
            'achievement' as type,
            CONCAT('Unlocked achievement: ', a.name) as description,
            0 as is_xp,
            ua.unlocked_at as timestamp 
          FROM user_achievements ua
          JOIN achievements a ON ua.achievement_id = a.id
          WHERE ua.user_id = ? 
          ORDER BY ua.unlocked_at DESC
        `;
        const achievements = await executeQuery(achievementsQuery, [userId]);
        activitiesFromOtherSources.push(...achievements);
        console.log(`Added ${achievements.length} achievements`);
        
        // Store these in user_activity table using batch insert
        if (achievements.length > 0) {
          try {
            const values = achievements.map(achievement => [
              achievement.user_id, 
              achievement.type, 
              achievement.description, 
              achievement.amount, 
              achievement.is_xp, 
              achievement.timestamp
            ]);
            
            const placeholders = values.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
            const flatValues = values.flat();
            
            await executeQuery(`
              INSERT INTO user_activity (user_id, type, description, amount, is_xp, timestamp)
              VALUES ${placeholders}
              ON DUPLICATE KEY UPDATE amount = amount
            `, flatValues);
            
            console.log(`Batch inserted ${achievements.length} achievements to user_activity`);
          } catch (err) {
            console.error('Error batch inserting achievements:', err);
          }
        }
      } catch (error) {
        console.error('Error fetching achievements:', error);
      }
      
      // Use the collected activities if user_activity is empty
      if (activities.length === 0 && activitiesFromOtherSources.length > 0) {
        activities = activitiesFromOtherSources
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, limit);
        console.log(`Using ${activities.length} activities from other sources`);
      }
    }
    
    // Transform to response format
    const formattedActivities = activities.map((activity: any) => ({
      id: activity.id,
      type: activity.activity_type || activity.type,
      description: activity.description,
      amount: activity.amount,
      is_xp: Boolean(activity.is_xp),
      timestamp: activity.timestamp
    }));
    
    res.json({
      success: true,
      data: formattedActivities
    });
  } catch (error) {
    console.error('Error fetching activity:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

// Optimized version that uses a single query with UNION
export async function getActivityOptimized(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    
    // First try to get from user_activity table
    const activities = await executeQuery(
      `SELECT id, user_id, type as activity_type, description, amount, is_xp, timestamp
       FROM user_activity 
       WHERE user_id = ? 
       ORDER BY timestamp DESC 
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );
    
    // If we have activities, return them
    if (activities.length > 0) {
      const formattedActivities = activities.map((activity: any) => ({
        id: activity.id,
        type: activity.activity_type,
        description: activity.description,
        amount: activity.amount,
        is_xp: Boolean(activity.is_xp),
        timestamp: activity.timestamp
      }));
      
      return res.json({
        success: true,
        data: formattedActivities
      });
    }
    
    // If no activities in user_activity table, get from all sources using UNION
    const unionQuery = `
      (SELECT 
        'farming' as type,
        'Claimed farming rewards' as description,
        tokens_earned as amount,
        0 as is_xp,
        COALESCE(claimed_at, end_time) as timestamp
      FROM farming_sessions 
      WHERE user_id = ? AND claimed = 1)
      
      UNION ALL
      
      (SELECT 
        'task' as type,
        CONCAT('Completed task: ', t.title) as description,
        t.reward as amount,
        0 as is_xp,
        ut.completed_at as timestamp
      FROM user_tasks ut
      JOIN tasks t ON ut.task_id = t.id
      WHERE ut.user_id = ? AND ut.completed = 1)
      
      UNION ALL
      
      (SELECT 
        'achievement' as type,
        CONCAT('Unlocked achievement: ', a.name) as description,
        a.reward_tokens as amount,
        0 as is_xp,
        ua.unlocked_at as timestamp
      FROM user_achievements ua
      JOIN achievements a ON ua.achievement_id = a.id
      WHERE ua.user_id = ?)
      
      ORDER BY timestamp DESC
      LIMIT ? OFFSET ?
    `;
    
    const allActivities = await executeQuery(unionQuery, [userId, userId, userId, limit, offset]);
    
    const formattedActivities = allActivities.map((activity: any, index: number) => ({
      id: index + 1,
      type: activity.type,
      description: activity.description,
      amount: activity.amount,
      is_xp: Boolean(activity.is_xp),
      timestamp: activity.timestamp
    }));
    
    res.json({
      success: true,
      data: formattedActivities
    });
  } catch (error) {
    console.error('Error fetching activity:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}