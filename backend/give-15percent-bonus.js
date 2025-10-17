#!/usr/bin/env node
// backend/give-15percent-bonus.js

const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env') });

async function give15PercentBonus() {
  let connection;
  
  try {
    // Create connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT || 3306
    });

    console.log('Connected to database successfully');

    // First, create a backup table
    const backupTableName = `users_backup_${new Date().getTime()}`;
    await connection.execute(`CREATE TABLE ${backupTableName} AS SELECT * FROM users`);
    console.log(`Backup created: ${backupTableName}`);

    // Get current user count and total tokens
    const [countResult] = await connection.execute('SELECT COUNT(*) as count, SUM(tokens) as totalBalance FROM users');
    console.log(`Total users: ${countResult[0].count}`);
    console.log(`Total tokens before bonus: ${countResult[0].totalBalance}`);

    // Test mode - first try with just a few users
    if (process.argv[2] === '--test') {
      console.log('\n=== TEST MODE - Processing first 5 users ===');
      const [testUsers] = await connection.execute('SELECT id, username, tokens FROM users LIMIT 5');
      
      for (const user of testUsers) {
        const bonus = Math.floor(user.tokens * 0.15);
        const newBalance = user.tokens + bonus;
        
        console.log(`User ${user.username} (ID: ${user.id}): ${user.tokens} + ${bonus} = ${newBalance}`);
        
        await connection.execute(
          'UPDATE users SET tokens = ? WHERE id = ?',
          [newBalance, user.id]
        );
      }
      
      console.log('\nTest completed. Run without --test flag to apply to all users.');
      return;
    }

    // Full execution - apply 15% bonus to all users
    console.log('\n=== Applying 15% bonus to all users ===');
    
    // Update all users with 15% bonus
    const [updateResult] = await connection.execute(`
      UPDATE users 
      SET tokens = tokens + FLOOR(tokens * 0.15)
      WHERE tokens > 0
    `);
    
    console.log(`Updated ${updateResult.affectedRows} users with positive balance`);

    // Log the bonus distribution
    console.log('Bonus distribution completed');

    // Get new totals
    const [newCountResult] = await connection.execute('SELECT COUNT(*) as count, SUM(tokens) as totalBalance FROM users');
    console.log(`\n=== Final Results ===`);
    console.log(`Total tokens after bonus: ${newCountResult[0].totalBalance}`);
    console.log(`Total bonus distributed: ${newCountResult[0].totalBalance - countResult[0].totalBalance}`);

    // Create a notification for all users
    await connection.execute(`
      INSERT INTO notifications (user_id, type, title, message, data, created_at)
      SELECT id, 'bonus', 'Token Bonus! 🎉', 'You received a one-time 15% bonus on your PZPNY tokens!', 
        JSON_OBJECT('amount', FLOOR(tokens * 0.15)), NOW()
      FROM users
      WHERE tokens > 0
    `);
    
    console.log('Notifications created for all users');

  } catch (error) {
    console.error('Error giving bonus:', error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run the function
give15PercentBonus()
  .then(() => {
    console.log('\n✅ 15% bonus distribution completed successfully!');
    process.exit(0);
  })
  .catch(error => {
    console.error('Failed to distribute bonus:', error);
    process.exit(1);
  });