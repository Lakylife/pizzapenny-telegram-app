// telegram-bot.ts
import TelegramBot from 'node-telegram-bot-api';
import { getConnection } from './config/database';
import { ResultSetHeader } from 'mysql2';
import jwt from 'jsonwebtoken';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBHOOK_URL = process.env.WEBHOOK_URL || 'https://api3.pizzapenny.com';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || ''; // Admin username for /all command

// Create bot instance (webhook mode)
export const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { webHook: true });

// Temporary storage for support sessions and admin announcement sessions
const supportSessions: { [userId: number]: boolean } = {};
const adminAnnouncementSessions: { [userId: number]: boolean } = {};

// Function to format payment info with blockchain link
function formatPaymentInfo(payment: any): string {
  const chainName = payment.chain || 'ETH';
  let explorerUrl = '';
  
  switch(chainName.toUpperCase()) {
    case 'ETH':
      explorerUrl = `https://etherscan.io/tx/${payment.transaction_hash}`;
      break;
    case 'BSC':
      explorerUrl = `https://bscscan.com/tx/${payment.transaction_hash}`;
      break;
    case 'POLYGON':
      explorerUrl = `https://polygonscan.com/tx/${payment.transaction_hash}`;
      break;
    default:
      explorerUrl = 'N/A';
  }
  
  return `💳 Payment #${payment.id}:\n` +
    `   Amount: ${payment.amount} ${payment.currency}\n` +
    `   Status: ${payment.status}\n` +
    `   Date: ${new Date(payment.created_at).toLocaleString()}\n` +
    `   Chain: ${chainName}\n` +
    `   TX: ${explorerUrl}`;
}

// Generate unique referral code
async function generateReferralCode(connection: any): Promise<string> {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  // Check uniqueness
  const [existing] = await connection.execute(
    'SELECT id FROM users WHERE referral_code = ?',
    [code]
  );
  
  if ((existing as any).length > 0) {
    return generateReferralCode(connection); // Recursively try again
  }
  
  return code;
}

// Handle /start command
bot.onText(/\/start(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const username = msg.from?.username || `user${userId}`;
  const firstName = msg.from?.first_name || '';
  const lastName = msg.from?.last_name || '';
  const isPremium = (msg.from as any)?.is_premium || false;
  const referralCode = match?.[1] || null;
  
  if (!userId) {
    bot.sendMessage(chatId, 'Error: Cannot identify user');
    return;
  }
  
  const connection = await getConnection();
  
  try {
    await connection.beginTransaction();
    
    // Check if user exists
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE telegram_id = ?',
      [userId.toString()]
    );
    
    let dbUserId: number;
    let isNewUser = false;
    
    if ((users as any).length === 0) {
      isNewUser = true;
      
      // Check referral code if provided
      let referrerId: number | null = null;
      if (referralCode) {
        const [referrers] = await connection.execute(
          'SELECT id FROM users WHERE referral_code = ?',
          [referralCode]
        );
        
        if ((referrers as any).length > 0) {
          referrerId = (referrers as any)[0].id;
        }
      }
      
      // Generate unique referral code for new user
      const newReferralCode = await generateReferralCode(connection);
      
      // Create new user
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (
          telegram_id, 
          username, 
          first_name, 
          last_name,
          referral_code, 
          referred_by, 
          is_premium,
          tokens, 
          level, 
          experience
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId.toString(),
          username,
          firstName,
          lastName,
          newReferralCode,
          referrerId,
          isPremium,
          100, // Welcome bonus
          1,
          0
        ]
      );
      
      dbUserId = result.insertId;
      
      // Create user stats
      await connection.execute(
        'INSERT INTO user_stats (user_id) VALUES (?)',
        [dbUserId]
      );
      
      // Create farming session
      await connection.execute(
        'INSERT INTO farming_sessions (user_id) VALUES (?)',
        [dbUserId]
      );
      
      // Add referral bonus if applicable
      if (referrerId) {
        await connection.execute(
          'UPDATE users SET tokens = tokens + 50 WHERE id = ?',
          [referrerId]
        );
        
        // Notify referrer
        const [referrer] = await connection.execute(
          'SELECT telegram_id FROM users WHERE id = ?',
          [referrerId]
        );
        if ((referrer as any).length > 0) {
          bot.sendMessage(
            (referrer as any)[0].telegram_id,
            `🎉 Your friend ${username} joined using your referral code! You earned 50 tokens!`
          );
        }
      }
    } else {
      dbUserId = (users as any)[0].id;
      
      // Update user info - neupravujeme username
      await connection.execute(
        `UPDATE users SET 
          first_name = ?, 
          last_name = ?,
          is_premium = ?,
          updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?`,
        [firstName, lastName, isPremium, dbUserId]
      );
    }
    
    await connection.commit();
    
    // Generate token for the user
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      bot.sendMessage(chatId, 'Service temporarily unavailable. Please try again later.');
      return;
    }
    
    const token = jwt.sign(
      { userId: dbUserId, telegram_id: userId.toString() },
      jwtSecret,
      { expiresIn: '30d' }
    );
    
    // Send welcome message with web app button and additional options
    const keyboard = {
      inline_keyboard: [
        [
          { text: 'Start Game', web_app: { url: 'https://mini.pizzapenny.com/' } }
        ],
        [
          { text: 'Join Community', url: 'https://t.me/PizzaPennyEth' }
        ],
        [
          { text: '🐦 X', url: 'https://x.com/pizzapennyeth' },
          { text: '📷 Instagram', url: 'https://www.instagram.com/pizzapennyeth' }
        ],
        [
          { text: '📈 CoinMarketCap', url: 'https://coinmarketcap.com/community/profile/pizzapenny/' },
          { text: '💱 Binance', url: 'https://www.binance.com/en/square/profile/pizzapenny' }
        ],
        [
          { text: '🆘 Support', callback_data: 'support_clicked' }
        ]
      ]
    };
    
    const welcomeMessage = isNewUser 
      ? `Hey @${username}${referralCode ? ` (referred by ${referralCode})` : ''}! 🍕 Welcome to Pizza - your ultimate crypto playground! 🚀\n\nDive into the fun and start collecting free $PZPNY tokens, or grab a boost to earn even more tokens in-game! 🎮\n\nComplete tasks and be sure to snag those presale tokens on time. This is going to be huge, so start capturing awesome experiences today! 🏆\n\nGot friends? Bring them along! The more, the merrier! 🌱\n\nRemember: Pizza Penny is just the beginning of an amazing meme project. Be among the first! Opportunities await. 🌼`
      : `Hey @${username}! 🍕 Welcome back to Pizza - your ultimate crypto playground! 🚀\n\nDive into the fun and start collecting free $PZPNY tokens, or grab a boost to earn even more tokens in-game! 🎮\n\nComplete tasks and be sure to snag those presale tokens on time. This is going to be huge, so start capturing awesome experiences today! 🏆\n\nGot friends? Bring them along! The more, the merrier! 🌱\n\nRemember: Pizza Penny is just the beginning of an amazing meme project. Be among the first! Opportunities await. 🌼`;
    
    console.log('Sending telegram message with keyboard:', JSON.stringify(keyboard, null, 2));
    bot.sendMessage(chatId, welcomeMessage, { reply_markup: keyboard })
      .then(sentMessage => {
        console.log('Message sent successfully:', sentMessage.message_id);
      })
      .catch(err => {
        console.error('Failed to send message:', err);
      });
    
  } catch (error) {
    await connection.rollback();
    console.error('Error handling /start command:', error);
    bot.sendMessage(chatId, 'Sorry, an error occurred. Please try again later.');
  } finally {
    connection.release();
  }
});

// Handle other commands
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  const helpText = `
🍕 PizzaPenny Help

Commands:
/start - Start the bot and open PizzaPenny
/help - Show this help message
/stats - View your statistics
/referral - Get your referral link

Tap the "Open PizzaPenny" button to access the full app!
  `;
  bot.sendMessage(chatId, helpText);
});

bot.onText(/\/stats/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  
  if (!userId) return;
  
  const connection = await getConnection();
  
  try {
    const [users] = await connection.execute(
      `SELECT u.*, us.* 
       FROM users u 
       LEFT JOIN user_stats us ON u.id = us.user_id 
       WHERE u.telegram_id = ?`,
      [userId.toString()]
    );
    
    if ((users as any).length === 0) {
      bot.sendMessage(chatId, 'Please use /start first to create your account.');
      return;
    }
    
    const user = (users as any)[0];
    const stats = `
📊 Your Statistics

🍕 Tokens: ${user.tokens}
📈 Level: ${user.level}
⭐ Experience: ${user.experience}
🏆 Total Earned: ${user.total_earned || 0}
🎮 Games Won: ${user.games_won || 0}
✅ Tasks Completed: ${user.tasks_completed || 0}
    `;
    
    bot.sendMessage(chatId, stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    bot.sendMessage(chatId, 'Error retrieving stats. Please try again.');
  } finally {
    connection.release();
  }
});

bot.onText(/\/referral/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  
  if (!userId) return;
  
  const connection = await getConnection();
  
  try {
    const [users] = await connection.execute(
      'SELECT referral_code FROM users WHERE telegram_id = ?',
      [userId.toString()]
    );
    
    if ((users as any).length === 0) {
      bot.sendMessage(chatId, 'Please use /start first to create your account.');
      return;
    }
    
    const referralCode = (users as any)[0].referral_code;
    const referralLink = `https://t.me/${process.env.BOT_USERNAME || 'pizzapenny_bot'}?start=${referralCode}`;
    
    const message = `
🎁 Your Referral Link

Share this link with friends and earn 50 tokens for each friend who joins!

${referralLink}

Your referral code: ${referralCode}
    `;
    
    bot.sendMessage(chatId, message);
  } catch (error) {
    console.error('Error getting referral:', error);
    bot.sendMessage(chatId, 'Error retrieving referral link. Please try again.');
  } finally {
    connection.release();
  }
});

// Handle support button callback
bot.on('callback_query', async (callbackQuery) => {
  try {
    const userId = callbackQuery.from.id;
    const chatId = callbackQuery.message?.chat.id;

    if (!chatId) return;

    if (callbackQuery.data === 'support_clicked') {
      // First check if user exists in database
      const connection = await getConnection();
      try {
        const [users] = await connection.execute(
          'SELECT id FROM users WHERE telegram_id = ?',
          [userId.toString()]
        );
        
        if ((users as any).length === 0) {
          await bot.sendMessage(chatId, 'You need to start the game first using /start command before using support.');
          await bot.answerCallbackQuery(callbackQuery.id);
          return;
        }
        
        // Enable support mode for this user
        supportSessions[userId] = true;
        
        // Send instructions to the user
        await bot.sendMessage(
          chatId,
          'Please describe your issue or question. Your message will be forwarded to our support team.'
        );
        
        // Answer the callback query
        await bot.answerCallbackQuery(callbackQuery.id);
      } finally {
        connection.release();
      }
    }
  } catch (error) {
    console.error('Error in callback query handling:', error);
    if (callbackQuery?.message?.chat?.id) {
      await bot.sendMessage(callbackQuery.message.chat.id, 'An error occurred. Please try again later.');
    }
    if (callbackQuery?.id) {
      await bot.answerCallbackQuery(callbackQuery.id);
    }
  }
});

// Handle regular messages for support sessions
bot.on('message', async (msg) => {
  const chatType = msg.chat.type;
  const userId = msg.from?.id;

  if (!userId) return;

  // Handle support messages in private chat
  if (chatType === 'private' && supportSessions[userId]) {
    const chatId = msg.chat.id;
    try {
      // Check if user exists in database
      const connection = await getConnection();
      try {
        const [users] = await connection.execute(
          'SELECT id FROM users WHERE telegram_id = ?',
          [userId.toString()]
        );
        
        if ((users as any).length === 0) {
          await bot.sendMessage(chatId, 'You need to start the game first using /start command before using support.');
          delete supportSessions[userId];
          return;
        }

        // Forward message to admin (you can replace this with your admin ID)
        const adminId = process.env.ADMIN_TELEGRAM_ID || '1029377928';
        try {
          await bot.sendMessage(
            parseInt(adminId),
            `Support message from user @${msg.from?.username || 'Unknown'} (ID: ${userId}):\n\n${msg.text}`
          );

          // Respond to the user
          await bot.sendMessage(chatId, 'Thank you. We have forwarded your message to support.');
        } catch (forwardError) {
          console.error('Error forwarding message:', forwardError);
          await bot.sendMessage(chatId, 'Failed to send message to support. Please try again later.');
        }

        // End the support session
        delete supportSessions[userId];
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Error in support message handling:', error);
      try {
        await bot.sendMessage(chatId, 'An error occurred. Please try again later.');
      } catch (sendError) {
        console.error('Error sending error message:', sendError);
      }
      delete supportSessions[userId];
    }
    return;
  }

  // Handle admin announcement messages
  if (chatType === 'private' && adminAnnouncementSessions[userId]) {
    const chatId = msg.chat.id;
    const username = msg.from?.username;

    // Verify admin
    if (username !== ADMIN_USERNAME) {
      delete adminAnnouncementSessions[userId];
      return;
    }

    let announcementText = '';
    let media = null;
    let mediaType = '';

    if (msg.photo) {
      const photoArray = msg.photo;
      media = photoArray[photoArray.length - 1].file_id;
      mediaType = 'photo';
      announcementText = msg.caption || 'No caption provided.';
    } else if (msg.video) {
      media = msg.video.file_id;
      mediaType = 'video';
      announcementText = msg.caption || 'No caption provided.';
    } else if (msg.text) {
      announcementText = msg.text;
    }

    if (!announcementText && !media) {
      bot.sendMessage(chatId, 'No valid message detected (no text, caption, photo, or video). Broadcast canceled.');
      delete adminAnnouncementSessions[userId];
      return;
    }

    bot.sendMessage(chatId, 'Sending message to all users...');
    await sendAnnouncementToAllUsers(announcementText, media, mediaType);
    bot.sendMessage(chatId, 'Message sent to all users successfully.');
    delete adminAnnouncementSessions[userId];
  }
});

// Function for sending announcements to all users
const sendAnnouncementToAllUsers = async (message: string, media?: string | null, mediaType?: string) => {
  const connection = await getConnection();
  try {
    const [results] = await connection.execute('SELECT telegram_id, username FROM users');
    const users = results as any[];

    console.log(`Preparing to send an announcement to ${users.length} users...`);

    for (const user of users) {
      try {
        if (media && mediaType) {
          if (mediaType === 'photo') {
            await bot.sendPhoto(parseInt(user.telegram_id), media, { caption: message });
          } else if (mediaType === 'video') {
            await bot.sendVideo(parseInt(user.telegram_id), media, { caption: message });
          }
        } else {
          await bot.sendMessage(parseInt(user.telegram_id), message);
        }
        console.log(`Message sent to userID=${user.telegram_id} (@${user.username})`);
      } catch (error: any) {
        if (error.code === 'ETELEGRAM' && error.response?.body?.error_code === 403) {
          console.warn(`Cannot send message to userID=${user.telegram_id} (@${user.username}): ${error.response.body.description}`);
        } else {
          console.error(`Failed to send message to userID=${user.telegram_id} (@${user.username}):`, error);
        }
      }
    }

    console.log('All messages processed.');
  } finally {
    connection.release();
  }
};

// Handler for /{user_id} commands (Admin only)
bot.onText(/^\/([0-9]+)(?:\s+(.+))?$/, async (msg, match) => {
  const chatId = msg.chat.id;
  const username = msg.from?.username;
  const targetUserId = match?.[1];
  const messageText = match?.[2];

  // Admin only
  if (username !== ADMIN_USERNAME) {
    return; // Silently ignore non-admin commands
  }

  if (!targetUserId) return;

  const connection = await getConnection();
  try {
    // Get user info
    const [users] = await connection.execute(
      `SELECT u.*, 
        (SELECT COUNT(*) FROM presale_purchases WHERE user_id = u.id) as purchase_count,
        (SELECT SUM(tokens_purchased) FROM presale_purchases WHERE user_id = u.id) as total_presale_tokens
       FROM users u 
       WHERE u.telegram_id = ?`,
      [targetUserId]
    );

    if ((users as any).length === 0) {
      bot.sendMessage(chatId, `User with ID ${targetUserId} not found.`);
      return;
    }

    const user = (users as any)[0];

    // If no message provided, show user info
    if (!messageText || messageText.trim() === '') {
      // Get payment records
      const [payments] = await connection.execute(
        `SELECT * FROM presale_purchases WHERE user_id = ? ORDER BY created_at DESC`,
        [user.id]
      );

      let userInfo = `👤 User Information:\n\n`;
      userInfo += `Username: @${user.username}\n`;
      userInfo += `Telegram ID: ${user.telegram_id}\n`;
      userInfo += `Tokens: ${user.tokens}\n`;
      userInfo += `Presale Tokens: ${user.total_presale_tokens || 0}\n`;
      userInfo += `Level: ${user.level}\n`;
      userInfo += `Experience: ${user.experience}\n`;
      userInfo += `Premium: ${user.is_premium ? 'Yes' : 'No'}\n`;
      userInfo += `Referred by: ${user.referred_by || 'None'}\n`;
      userInfo += `Referral code: ${user.referral_code}\n`;
      userInfo += `Created: ${new Date(user.created_at).toLocaleString()}\n`;
      userInfo += `\n💰 Payment History (${(payments as any).length} records):\n`;

      if ((payments as any).length > 0) {
        (payments as any).forEach((payment: any) => {
          userInfo += `\n${formatPaymentInfo(payment)}\n`;
        });
      } else {
        userInfo += `No payment records found.\n`;
      }

      await bot.sendMessage(chatId, userInfo);
    } else {
      // Send message to user
      try {
        await bot.sendMessage(
          parseInt(targetUserId),
          `📩 Message from support:\n\n${messageText}`
        );
        await bot.sendMessage(chatId, `✅ Message sent to @${user.username} (${targetUserId})`);
      } catch (error: any) {
        if (error.code === 'ETELEGRAM' && error.response?.body?.error_code === 403) {
          await bot.sendMessage(chatId, `❌ Cannot send message to @${user.username}: User blocked the bot`);
        } else {
          await bot.sendMessage(chatId, `❌ Failed to send message: ${error.message}`);
        }
      }
    }
  } catch (error) {
    console.error('Error in user command handler:', error);
    await bot.sendMessage(chatId, 'An error occurred while processing the command.');
  } finally {
    connection.release();
  }
});

// /all command (Admin only) - waits for the next message from the SAME admin
bot.onText(/^\/all$/, async (msg) => {
  const chatId = msg.chat.id;
  const username = msg.from?.username;

  // Admin only
  if (username !== ADMIN_USERNAME) {
    bot.sendMessage(chatId, 'You are not authorized to use this command.');
    return;
  }

  // Prompt admin for the announcement
  bot.sendMessage(chatId, 'Please send the announcement message now. You can send text, photo with caption, or video with caption. (This must be your very next message.)');

  // Set admin announcement session
  const userId = msg.from?.id;
  if (userId) {
    adminAnnouncementSessions[userId] = true;
  }
});

// Handle pre-checkout query for Telegram Stars payments
bot.on('pre_checkout_query', async (query) => {
  const queryId = query.id;
  const payload = query.invoice_payload;
  const totalAmount = query.total_amount;
  const currency = query.currency;
  
  console.log('[STARS PAYMENT] Pre-checkout query:', {
    queryId,
    payload,
    totalAmount,
    currency,
    userId: query.from.id
  });
  
  try {
    // Parse payload to get payment details
    const paymentData = JSON.parse(payload);
    
    // Basic validation
    if (currency !== 'XTR') {
      console.error('[STARS PAYMENT] Invalid currency:', currency);
      await bot.answerPreCheckoutQuery(queryId, false, {
        error_message: 'Invalid payment currency'
      });
      return;
    }
    
    // Validate payment type and amount
    if (paymentData.type === 'premium') {
      const PREMIUM_PRICING = {
        '1week': 125,
        '1month': 150,
        '3months': 375,
        '6months': 500,
      };
      
      const expectedAmount = PREMIUM_PRICING[paymentData.plan as keyof typeof PREMIUM_PRICING];
      if (!expectedAmount || totalAmount !== expectedAmount) {
        console.error('[STARS PAYMENT] Invalid amount for premium plan:', {
          plan: paymentData.plan,
          expected: expectedAmount,
          received: totalAmount
        });
        await bot.answerPreCheckoutQuery(queryId, false, {
          error_message: 'Invalid payment amount'
        });
        return;
      }
    }
    
    // Approve the payment
    await bot.answerPreCheckoutQuery(queryId, true);
    console.log('[STARS PAYMENT] Pre-checkout approved:', queryId);
    
  } catch (error) {
    console.error('[STARS PAYMENT] Pre-checkout error:', error);
    await bot.answerPreCheckoutQuery(queryId, false, {
      error_message: 'Payment validation failed'
    });
  }
});

// Handle successful payment
bot.on('successful_payment', async (msg) => {
  const payment = msg.successful_payment;
  const userId = msg.from?.id;
  const chatId = msg.chat.id;
  
  if (!payment || !userId) {
    console.error('[STARS PAYMENT] Invalid payment data');
    return;
  }
  
  console.log('[STARS PAYMENT] Successful payment received:', {
    userId,
    chatId,
    payload: payment.invoice_payload,
    totalAmount: payment.total_amount,
    currency: payment.currency,
    telegramPaymentChargeId: payment.telegram_payment_charge_id,
    providerPaymentChargeId: payment.provider_payment_charge_id
  });
  
  const connection = await getConnection();
  
  try {
    await connection.beginTransaction();
    
    // Parse payment payload
    const paymentData = JSON.parse(payment.invoice_payload);
    
    // Find user in database
    const [users] = await connection.execute(
      'SELECT id, username, tokens, is_premium FROM users WHERE telegram_id = ?',
      [userId.toString()]
    );
    
    if ((users as any).length === 0) {
      console.error('[STARS PAYMENT] User not found:', userId);
      await bot.sendMessage(chatId, '❌ User not found. Please use /start first.');
      return;
    }
    
    const user = (users as any)[0];
    
    // Process payment based on type
    if (paymentData.type === 'premium') {
      // Handle premium subscription
      const planDurations = {
        '1week': 7,
        '1month': 30,
        '3months': 90,
        '6months': 180,
      };
      
      const duration = planDurations[paymentData.plan as keyof typeof planDurations];
      if (!duration) {
        throw new Error('Invalid premium plan');
      }
      
      // Calculate expiry date
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + duration);
      
      // Update user premium status
      await connection.execute(
        `UPDATE users SET 
          is_premium = 1, 
          premium_expires_at = ?,
          updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?`,
        [expiryDate, user.id]
      );
      
      // Record payment transaction
      await connection.execute(
        `INSERT INTO premium_payments (
          user_id, 
          plan, 
          amount_stars, 
          telegram_payment_charge_id,
          provider_payment_charge_id,
          status,
          expires_at
        ) VALUES (?, ?, ?, ?, ?, 'completed', ?)`,
        [
          user.id,
          paymentData.plan,
          payment.total_amount,
          payment.telegram_payment_charge_id,
          payment.provider_payment_charge_id,
          expiryDate
        ]
      );
      
      await connection.commit();
      
      // Send success message
      const planLabels = {
        '1week': '1 Week',
        '1month': '1 Month', 
        '3months': '3 Months',
        '6months': '6 Months'
      };
      
      await bot.sendMessage(chatId, 
        `🎉 Premium activated successfully!\n\n` +
        `✨ Plan: ${planLabels[paymentData.plan as keyof typeof planLabels]}\n` +
        `⭐ Cost: ${payment.total_amount} Stars\n` +
        `📅 Expires: ${expiryDate.toLocaleDateString()}\n\n` +
        `Premium benefits:\n` +
        `• 3x Level Rewards\n` +
        `• Zero Transfer Fees\n` +
        `• Premium Tasks\n` +
        `• Higher Referral Rate (15%)\n\n` +
        `Enjoy your premium experience! 🚀`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Open PizzaPenny', web_app: { url: 'https://mini.pizzapenny.com/' } }]
            ]
          }
        }
      );
      
    } else if (paymentData.type === 'shop_listing') {
      // Handle shop listing fee payment
      await connection.execute(
        `INSERT INTO shop_listing_payments (
          user_id,
          amount_tokens,
          price_stars,
          listing_fee_stars,
          telegram_payment_charge_id,
          provider_payment_charge_id,
          status
        ) VALUES (?, ?, ?, ?, ?, ?, 'completed')`,
        [
          user.id,
          paymentData.amount,
          paymentData.price || 0,
          payment.total_amount,
          payment.telegram_payment_charge_id,
          payment.provider_payment_charge_id
        ]
      );
      
      await connection.commit();
      
      await bot.sendMessage(chatId, 
        `✅ Listing fee paid successfully!\n\n` +
        `You can now create your token listing in the marketplace.`
      );
      
    } else if (paymentData.type === 'shop_purchase') {
      // Handle token purchase
      await connection.execute(
        `INSERT INTO shop_purchases (
          user_id,
          listing_id,
          amount_stars,
          telegram_payment_charge_id,
          provider_payment_charge_id,
          status
        ) VALUES (?, ?, ?, ?, ?, 'completed')`,
        [
          user.id,
          paymentData.listingId,
          payment.total_amount,
          payment.telegram_payment_charge_id,
          payment.provider_payment_charge_id
        ]
      );
      
      await connection.commit();
      
      await bot.sendMessage(chatId, 
        `✅ Token purchase successful!\n\n` +
        `Your tokens have been added to your account.`
      );
    }
    
    console.log('[STARS PAYMENT] Payment processed successfully:', {
      userId: user.id,
      type: paymentData.type,
      amount: payment.total_amount
    });
    
  } catch (error) {
    await connection.rollback();
    console.error('[STARS PAYMENT] Payment processing error:', error);
    
    await bot.sendMessage(chatId, 
      `❌ Payment received but processing failed. Please contact support.\n\n` +
      `Payment ID: ${payment.telegram_payment_charge_id}`
    );
  } finally {
    connection.release();
  }
});

// Set webhook
// Flag to prevent multiple webhook setup attempts
let webhookSetupInProgress = false;
let webhookSetupCompleted = false;

export async function setupWebhook() {
  // Prevent multiple simultaneous webhook setup attempts
  if (webhookSetupInProgress || webhookSetupCompleted) {
    console.log('Webhook setup already in progress or completed, skipping...');
    return;
  }

  webhookSetupInProgress = true;

  try {
    const TELEGRAM_WEBHOOK_PATH = process.env.TELEGRAM_WEBHOOK_PATH || '/telegram-webhook';
    const webhookUrl = `${WEBHOOK_URL}${TELEGRAM_WEBHOOK_PATH}`;
    
    // Check current webhook info first to avoid unnecessary API calls
    const webhookInfo = await bot.getWebHookInfo();
    
    if (webhookInfo.url === webhookUrl) {
      console.log('Telegram webhook already configured correctly');
      webhookSetupCompleted = true;
      webhookSetupInProgress = false;
      return;
    }
    
    // Set webhook with retry logic and rate limiting
    await bot.setWebHook(webhookUrl);
    console.log('Telegram webhook configured successfully');
    webhookSetupCompleted = true;
    
  } catch (err: any) {
    console.error('Error setting Telegram webhook:', err.message || err);
    
    // If rate limited, wait before retrying
    if (err.response?.statusCode === 429 || err.code === 429) {
      const retryAfter = err.response?.body?.parameters?.retry_after || 60;
      console.log(`Rate limited, will retry webhook setup in ${retryAfter} seconds`);
      
      setTimeout(() => {
        webhookSetupInProgress = false;
        webhookSetupCompleted = false;
        setupWebhook();
      }, retryAfter * 1000);
    } else {
      // For other errors, mark as completed to prevent infinite retries
      webhookSetupCompleted = true;
    }
  } finally {
    webhookSetupInProgress = false;
  }
}