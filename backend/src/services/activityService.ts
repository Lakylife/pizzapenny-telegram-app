// services/activityService.ts
import { executeQuery } from '../config/database';

/**
 * Record a new activity for a user
 * @param userId The ID of the user
 * @param type The type of activity ('farming', 'task', 'achievement', 'level', 'game')
 * @param description A description of the activity
 * @param amount The amount of tokens or XP earned
 * @param isXP Whether the amount represents XP (true) or tokens (false)
 * @returns The ID of the created activity record
 */
// Cache table existence check
let tableExistsChecked = false;

export async function recordUserActivity(
  userId: number,
  type: string,
  description: string,
  amount: number,
  isXP: boolean = false
): Promise<number> {
  try {
    // Only check table existence once per application startup
    if (!tableExistsChecked) {
      try {
        const tableCheck = await executeQuery(
          `SELECT COUNT(*) as count FROM information_schema.tables 
           WHERE table_schema = DATABASE() AND table_name = 'user_activity'`
        );
        
        const tableExists = tableCheck[0]?.count > 0;
        
        if (!tableExists) {
          console.log('Creating user_activity table as it does not exist');
          await executeQuery(`
            CREATE TABLE IF NOT EXISTS user_activity (
              id INT AUTO_INCREMENT PRIMARY KEY,
              user_id INT NOT NULL,
              type VARCHAR(50) NOT NULL,
              description VARCHAR(255) NOT NULL,
              amount INT NOT NULL DEFAULT 0,
              is_xp TINYINT(1) NOT NULL DEFAULT 0,
              timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_user_id (user_id),
              INDEX idx_timestamp (timestamp)
            )
          `);
          console.log('User activity table created successfully');
        }
        tableExistsChecked = true;
      } catch (error) {
        console.error('Error checking/creating user_activity table:', error);
        tableExistsChecked = true; // Prevent repeated checks even on error
      }
    }

    // Use simple INSERT with minimal retry logic (maxRetries = 1)
    const result = await executeQuery(
      `INSERT INTO user_activity (user_id, type, description, amount, is_xp) 
       VALUES (?, ?, ?, ?, ?)`,
      [userId, type, description, amount, isXP ? 1 : 0],
      1 // Only retry once for activity logging
    );

    // Log activity for debugging
    console.log(`Recorded activity for user ${userId}: ${type} - ${description}, amount: ${amount}${isXP ? ' XP' : ' PZPNY'}`);
    
    return 1;
  } catch (error) {
    console.error('Error recording user activity:', error);
    // Don't throw error for activity logging - it's not critical
    return 0;
  }
}

// New function for batch activity recording to reduce lock contention
export async function recordUserActivitiesBatch(
  activities: Array<{
    userId: number;
    type: string;
    description: string;
    amount: number;
    isXP?: boolean;
  }>
): Promise<number> {
  if (activities.length === 0) return 0;
  
  try {
    const values = activities.map(activity => 
      [activity.userId, activity.type, activity.description, activity.amount, activity.isXP ? 1 : 0]
    );
    
    const placeholders = activities.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const flatValues = values.flat();
    
    await executeQuery(
      `INSERT INTO user_activity (user_id, type, description, amount, is_xp) 
       VALUES ${placeholders}`,
      flatValues,
      1 // Only retry once for batch operations
    );

    console.log(`Recorded ${activities.length} activities in batch`);
    return activities.length;
  } catch (error) {
    console.error('Error recording batch user activities:', error);
    return 0;
  }
}

/**
 * Get recent activity for a user
 * @param userId The ID of the user
 * @param limit Maximum number of records to return
 * @param offset Offset for pagination
 * @returns Array of activity records
 */
export async function getUserActivity(
  userId: number,
  limit: number = 10,
  offset: number = 0
): Promise<any[]> {
  try {
    const activities = await executeQuery(
      `SELECT id, user_id, type, description, amount, is_xp, timestamp 
       FROM user_activity 
       WHERE user_id = ? 
       ORDER BY timestamp DESC 
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );
    
    return activities;
  } catch (error) {
    console.error('Error getting user activity:', error);
    return [];
  }
}

/**
 * Get the total count of activity records for a user
 * @param userId The ID of the user
 * @returns Total count of activity records
 */
export async function getUserActivityCount(userId: number): Promise<number> {
  try {
    const [result] = await executeQuery(
      'SELECT COUNT(*) as total FROM user_activity WHERE user_id = ?',
      [userId]
    );
    
    return result.total || 0;
  } catch (error) {
    console.error('Error getting user activity count:', error);
    return 0;
  }
}