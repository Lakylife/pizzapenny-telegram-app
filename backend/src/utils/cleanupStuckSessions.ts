// backend/utils/cleanupStuckSessions.ts
import { getConnection } from '../config/database';

export async function cleanupStuckSessions() {
  const connection = await getConnection();
  
  try {
    console.log('[CLEANUP] Starting stuck session cleanup...');
    
    // Find and clean up sessions that have been active for more than 2 hours
    const result = await connection.execute(
      `UPDATE game_sessions 
       SET completed_at = NOW(), 
           score = COALESCE(score, 0),
           tokens_earned = COALESCE(tokens_earned, 0),
           pizzas_collected = COALESCE(pizzas_collected, 0),
           duration_seconds = TIMESTAMPDIFF(SECOND, created_at, NOW())
       WHERE completed_at IS NULL 
         AND created_at < DATE_SUB(NOW(), INTERVAL 2 HOUR)`,
      []
    );
    
    const affectedRows = (result[0] as any).affectedRows;
    
    if (affectedRows > 0) {
      console.log(`[CLEANUP] Cleaned up ${affectedRows} stuck session(s)`);
    }
    
  } catch (error) {
    console.error('[CLEANUP] Error cleaning up stuck sessions:', error);
  } finally {
    connection.release();
  }
}

// Run cleanup every 30 minutes
export function startSessionCleanupScheduler() {
  cleanupStuckSessions(); // Run immediately on startup
  setInterval(cleanupStuckSessions, 30 * 60 * 1000); // Run every 30 minutes
}