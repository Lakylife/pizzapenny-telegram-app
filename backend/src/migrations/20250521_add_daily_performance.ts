// migrations/20250521_add_daily_performance.ts
import { PoolConnection } from 'mysql2/promise';
import { getConnection } from '../config/database';

export async function up(): Promise<void> {
  const connection: PoolConnection = await getConnection();
  try {
    await connection.beginTransaction();

    // Add missing columns to user_stats
    await connection.execute(`
      ALTER TABLE user_stats
      ADD COLUMN IF NOT EXISTS daily_xp_earned INT DEFAULT 0
    `);

    // Add missing columns to user_tasks
    await connection.execute(`
      ALTER TABLE user_tasks
      ADD COLUMN IF NOT EXISTS claimed BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS claimed_at DATETIME
    `);

    // Add missing column to farming_sessions
    await connection.execute(`
      ALTER TABLE farming_sessions
      ADD COLUMN IF NOT EXISTS claimed_at DATETIME
    `);

    // Ensure indexes for performance
    await connection.execute(`
      CREATE INDEX IF NOT EXISTS idx_user_tasks_user_task ON user_tasks(user_id, task_id)
    `);
    await connection.execute(`
      CREATE INDEX IF NOT EXISTS idx_users_id ON users(id)
    `);
    await connection.execute(`
      CREATE INDEX IF NOT EXISTS idx_user_stats_user_id ON user_stats(user_id)
    `);
    await connection.execute(`
      CREATE INDEX IF NOT EXISTS idx_farming_sessions_user_id ON farming_sessions(user_id)
    `);

    await connection.commit();
    console.log('Database migrations completed successfully');
  } catch (error) {
    await connection.rollback();
    console.error('Migration error:', error);
    throw error;
  } finally {
    connection.release();
  }
}

export async function down(): Promise<void> {
  const connection: PoolConnection = await getConnection();
  try {
    await connection.beginTransaction();

    await connection.execute(`
      ALTER TABLE user_stats
      DROP COLUMN IF EXISTS daily_xp_earned
    `);

    await connection.execute(`
      ALTER TABLE user_tasks
      DROP COLUMN IF EXISTS claimed,
      DROP COLUMN IF NOT EXISTS claimed_at
    `);

    await connection.execute(`
      ALTER TABLE farming_sessions
      DROP COLUMN IF NOT EXISTS claimed_at
    `);

    await connection.execute(`
      DROP INDEX IF EXISTS idx_user_tasks_user_task ON user_tasks
    `);
    await connection.execute(`
      DROP INDEX IF EXISTS idx_users_id ON users
    `);
    await connection.execute(`
      DROP INDEX IF EXISTS idx_user_stats_user_id ON user_stats
    `);
    await connection.execute(`
      DROP INDEX IF EXISTS idx_farming_sessions_user_id ON farming_sessions
    `);

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    console.error('Rollback error:', error);
    throw error;
  } finally {
    connection.release();
  }
}