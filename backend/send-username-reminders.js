const mysql = require('mysql2/promise');
const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

// Telegram bot token
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '7815382938:AAET-aS7Wg4T2nAitL9xXJWOdl0YiOzNVfw';
const bot = new TelegramBot(BOT_TOKEN, { polling: false });

async function sendUsernameReminders() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'pizzapenny_user',
    password: process.env.DB_PASSWORD || 'PizzaPennySecure!2024',
    database: process.env.DB_NAME || 'lakylife_db'
  });

  try {
    console.log('🔍 Finding users without username...');
    
    // Find users without username who haven't received reminder
    const [users] = await connection.execute(`
      SELECT id, telegram_id, first_name, tokens, username_deadline
      FROM users 
      WHERE (username IS NULL OR username = '') 
      AND username_reminder_sent = FALSE
      AND telegram_id IS NOT NULL
      LIMIT 100
    `);

    console.log(`Found ${users.length} users without username`);

    let successCount = 0;
    let errorCount = 0;

    for (const user of users) {
      try {
        const daysLeft = Math.ceil((new Date(user.username_deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        
        const message = `
🚨 *URGENT: Username Required!* 🚨

Hello ${user.first_name || 'PizzaPenny User'}! 

You must set a username to continue using PizzaPenny.

⚠️ *WARNING:* You have *${daysLeft} days* to set your username.

After that, your account and all *${user.tokens} PZPNY tokens* will be deleted and redistributed to active users!

👉 *Open PizzaPenny now to set your username:*
https://t.me/PizzaPennyBot/start

Don't lose your tokens! Act now! 🍕💰
`;

        await bot.sendMessage(user.telegram_id, message, { 
          parse_mode: 'Markdown',
          disable_web_page_preview: false
        });

        // Mark as reminder sent
        await connection.execute(
          'UPDATE users SET username_reminder_sent = TRUE WHERE id = ?',
          [user.id]
        );

        successCount++;
        console.log(`✅ Sent reminder to user ${user.id} (${user.first_name})`);
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        errorCount++;
        console.error(`❌ Failed to send to user ${user.id}:`, error.message);
        
        // If user blocked bot or chat not found, mark as sent anyway
        if (error.message.includes('blocked') || error.message.includes('not found')) {
          await connection.execute(
            'UPDATE users SET username_reminder_sent = TRUE WHERE id = ?',
            [user.id]
          );
        }
      }
    }

    console.log('\n📊 Summary:');
    console.log(`✅ Successfully sent: ${successCount}`);
    console.log(`❌ Failed: ${errorCount}`);
    console.log(`📨 Total processed: ${users.length}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await connection.end();
    process.exit(0);
  }
}

// Run the script
sendUsernameReminders();