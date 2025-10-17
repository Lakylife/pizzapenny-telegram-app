// backend/find-real-user.js
const { getConnection } = require('./dist/config/database');

async function findRealUser() {
  const connection = await getConnection();
  
  try {
    // Find some real users
    const users = await connection.execute(`
      SELECT id, username, tokens, level FROM users 
      ORDER BY id ASC 
      LIMIT 5
    `);
    
    console.log('Real users in database:');
    console.table(users[0]);
    
    // Also check which users have played Pizza games recently
    const recentPlayers = await connection.execute(`
      SELECT DISTINCT u.id, u.username, u.tokens, COUNT(gs.id) as games_played
      FROM users u
      LEFT JOIN game_sessions gs ON u.id = gs.user_id
      GROUP BY u.id, u.username, u.tokens
      HAVING games_played > 0
      ORDER BY games_played DESC
      LIMIT 5
    `);
    
    console.log('Users who have played games:');
    console.table(recentPlayers[0]);
    
  } catch (error) {
    console.error('❌ Failed to find users:', error);
  } finally {
    connection.release();
  }
}

findRealUser().then(() => {
  console.log('User search completed');
  process.exit(0);
}).catch((error) => {
  console.error('Script failed:', error);
  process.exit(1);
});