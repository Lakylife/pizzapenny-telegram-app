// Cleanup old mining sessions to fix database state
const mysql = require('mysql2/promise');

async function cleanupOldSessions() {
  const connection = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'pizzapenny_user',
    password: 'PizzaPennySecure!2024',
    database: 'lakylife_db'
  });

  try {
    console.log('Cleaning up old mining sessions...');
    
    // 1. End all sessions older than 8 hours
    const maxAge = 8 * 60 * 60 * 1000; // 8 hours in ms
    const cutoffTime = new Date(Date.now() - maxAge);
    
    const [oldResult] = await connection.query(`
      UPDATE mobile_mining_sessions 
      SET end_time = NOW() 
      WHERE end_time IS NULL 
      AND start_time < ?
    `, [cutoffTime]);
    
    console.log(`Ended ${oldResult.affectedRows} sessions older than 8 hours`);
    
    // 2. For each user, keep only the newest active session and end the rest
    const [users] = await connection.query(`
      SELECT user_id, COUNT(*) as session_count
      FROM mobile_mining_sessions 
      WHERE end_time IS NULL 
      GROUP BY user_id 
      HAVING COUNT(*) > 1
      ORDER BY COUNT(*) DESC
    `);
    
    console.log(`Found ${users.length} users with multiple active sessions`);
    
    for (const user of users) {
      console.log(`User ${user.user_id} has ${user.session_count} active sessions`);
      
      // Get all sessions for this user
      const [sessions] = await connection.query(`
        SELECT id, start_time 
        FROM mobile_mining_sessions 
        WHERE user_id = ? AND end_time IS NULL 
        ORDER BY start_time DESC
      `, [user.user_id]);
      
      // Keep the newest (first in DESC order), end the rest
      const newestSession = sessions[0];
      const oldSessions = sessions.slice(1);
      
      if (oldSessions.length > 0) {
        const oldSessionIds = oldSessions.map(s => s.id);
        console.log(`  Keeping session ${newestSession.id}, ending sessions: ${oldSessionIds.join(', ')}`);
        
        const [endResult] = await connection.query(`
          UPDATE mobile_mining_sessions 
          SET end_time = NOW() 
          WHERE id IN (${oldSessionIds.map(() => '?').join(',')})
        `, oldSessionIds);
        
        console.log(`  Ended ${endResult.affectedRows} old sessions for user ${user.user_id}`);
      }
    }
    
    // 3. Show final state
    const [finalSessions] = await connection.query(`
      SELECT user_id, COUNT(*) as active_sessions
      FROM mobile_mining_sessions 
      WHERE end_time IS NULL 
      GROUP BY user_id 
      ORDER BY user_id
    `);
    
    console.log('\nFinal active sessions per user:');
    finalSessions.forEach(user => {
      console.log(`User ${user.user_id}: ${user.active_sessions} active session(s)`);
    });
    
    console.log('Cleanup completed!');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await connection.end();
  }
}

cleanupOldSessions();