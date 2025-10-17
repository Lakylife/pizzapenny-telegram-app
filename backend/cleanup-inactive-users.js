const mysql = require('mysql2/promise');
require('dotenv').config();

async function cleanupInactiveUsers() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'pizzapenny_user',
    password: process.env.DB_PASSWORD || 'PizzaPennySecure!2024',
    database: process.env.DB_NAME || 'lakylife_db'
  });

  try {
    await connection.beginTransaction();
    
    console.log('🧹 Starting cleanup of users without username...');
    
    // Find users whose deadline has passed
    const [expiredUsers] = await connection.execute(`
      SELECT id, username, tokens, presale_tokens, telegram_id, first_name
      FROM users 
      WHERE (username IS NULL OR username = '') 
      AND username_deadline <= NOW()
      AND deletion_scheduled = FALSE
    `);

    if (expiredUsers.length === 0) {
      console.log('✅ No users to clean up');
      await connection.commit();
      return;
    }

    console.log(`Found ${expiredUsers.length} users to delete`);

    // Calculate total tokens to redistribute
    let totalTokens = 0;
    let totalPresaleTokens = 0;
    
    for (const user of expiredUsers) {
      totalTokens += user.tokens || 0;
      totalPresaleTokens += user.presale_tokens || 0;
      console.log(`- User ${user.id} (${user.first_name}): ${user.tokens} PZPNY, ${user.presale_tokens} presale tokens`);
    }

    console.log(`\n💰 Total tokens to redistribute: ${totalTokens} PZPNY`);
    console.log(`💎 Total presale tokens to redistribute: ${totalPresaleTokens}`);

    // Get count of active users with username
    const [activeUsersCount] = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM users 
      WHERE username IS NOT NULL 
      AND username != ''
      AND deletion_scheduled = FALSE
    `);

    const activeCount = activeUsersCount[0].count;
    console.log(`👥 Active users with username: ${activeCount}`);

    if (activeCount === 0) {
      console.log('❌ No active users to redistribute tokens to');
      await connection.rollback();
      return;
    }

    // Calculate tokens per active user
    const tokensPerUser = Math.floor(totalTokens / activeCount);
    const presaleTokensPerUser = Math.floor(totalPresaleTokens / activeCount);

    console.log(`📊 Each active user will receive: ${tokensPerUser} PZPNY`);
    console.log(`📊 Each active user will receive: ${presaleTokensPerUser} presale tokens`);

    // Mark users for deletion
    const userIds = expiredUsers.map(u => u.id);
    await connection.execute(
      `UPDATE users SET deletion_scheduled = TRUE WHERE id IN (${userIds.map(() => '?').join(',')})`,
      userIds
    );

    // Redistribute tokens to active users
    if (tokensPerUser > 0) {
      await connection.execute(`
        UPDATE users 
        SET tokens = tokens + ?
        WHERE username IS NOT NULL 
        AND username != ''
        AND deletion_scheduled = FALSE
      `, [tokensPerUser]);
    }

    if (presaleTokensPerUser > 0) {
      await connection.execute(`
        UPDATE users 
        SET presale_tokens = presale_tokens + ?
        WHERE username IS NOT NULL 
        AND username != ''
        AND deletion_scheduled = FALSE
      `, [presaleTokensPerUser]);
    }

    // Create notifications for active users about redistribution
    if (tokensPerUser > 0 || presaleTokensPerUser > 0) {
      const message = `You received ${tokensPerUser} PZPNY${presaleTokensPerUser > 0 ? ` and ${presaleTokensPerUser} presale tokens` : ''} from redistributed inactive accounts!`;
      
      await connection.execute(`
        INSERT INTO notifications (user_id, type, title, message)
        SELECT id, 'reward', 'Token Redistribution', ?
        FROM users
        WHERE username IS NOT NULL 
        AND username != ''
        AND deletion_scheduled = FALSE
      `, [message]);
    }

    // Delete all related data for expired users
    for (const userId of userIds) {
      // Delete related records
      await connection.execute('DELETE FROM farming_sessions WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM user_tasks WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM user_achievements WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM user_stats WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM staking_positions WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM game_sessions WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM notifications WHERE user_id = ?', [userId]);
      await connection.execute('DELETE FROM token_transactions WHERE user_id = ?', [userId]);
    }

    // Finally delete the users
    await connection.execute(
      `DELETE FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
      userIds
    );

    await connection.commit();

    console.log('\n✅ Cleanup completed successfully!');
    console.log(`🗑️  Deleted ${expiredUsers.length} inactive users`);
    console.log(`💰 Redistributed ${totalTokens} PZPNY to ${activeCount} active users`);
    if (presaleTokensPerUser > 0) {
      console.log(`💎 Redistributed ${totalPresaleTokens} presale tokens to ${activeCount} active users`);
    }

  } catch (error) {
    await connection.rollback();
    console.error('❌ Error during cleanup:', error);
  } finally {
    await connection.end();
  }
}

// Run if called directly
if (require.main === module) {
  cleanupInactiveUsers()
    .then(() => process.exit(0))
    .catch(err => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = cleanupInactiveUsers;