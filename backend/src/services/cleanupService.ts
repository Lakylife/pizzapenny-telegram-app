// services/cleanupService.ts
import { getConnection } from '../config/database';

export async function cleanupOldGameSessions() {
  const connection = await getConnection();
  try {
    // Auto-complete game sessions older than 30 minutes
    const result = await connection.execute(`
      UPDATE game_sessions 
      SET score = 0, 
          tokens_earned = 0, 
          pizzas_collected = 0, 
          duration_seconds = 0, 
          completed_at = NOW() 
      WHERE completed_at IS NULL 
        AND created_at < DATE_SUB(NOW(), INTERVAL 30 MINUTE)
    `);
    
    const affectedRows = (result[0] as any).affectedRows;
    if (affectedRows > 0) {
      console.log(`[CLEANUP] Auto-completed ${affectedRows} old game sessions`);
    }
    
    // Delete very old completed sessions (older than 7 days)
    const deleteResult = await connection.execute(`
      DELETE FROM game_sessions 
      WHERE completed_at IS NOT NULL 
        AND completed_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
    `);
    
    const deletedRows = (deleteResult[0] as any).affectedRows;
    if (deletedRows > 0) {
      console.log(`[CLEANUP] Deleted ${deletedRows} old completed game sessions`);
    }
    
  } catch (error) {
    console.error('[CLEANUP] Error cleaning up game sessions:', error);
  } finally {
    connection.release();
  }
}

// Run cleanup every 5 minutes
export function startCleanupService() {
  setInterval(() => {
    cleanupOldGameSessions();
  }, 5 * 60 * 1000); // 5 minutes
  
  // Run once on startup
  cleanupOldGameSessions();
}