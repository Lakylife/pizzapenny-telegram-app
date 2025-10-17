// Script to clean up only recent notifications (last 1000)
const mysql = require('mysql2/promise');
require('dotenv').config();

// Database connection configuration
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'pizzapenny_user',
  password: process.env.DB_PASSWORD || 'PizzaPennySecure!2024',
  database: process.env.DB_NAME || 'lakylife_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

/**
 * Check if a message is problematic (HTML, XML, or too long)
 * @param {string|null} message - The message to check
 * @returns {boolean} - True if the message is problematic
 */
function isProblematicMessage(message) {
  // Handle null/undefined/non-string values
  if (!message || typeof message !== 'string') {
    return true;
  }
  
  // Check if message contains HTML/XML-like content
  if (message.includes('<html') || 
      message.includes('<!DOCTYPE') ||
      message.includes('System notification #') ||
      message.includes('Notification #') ||
      message === 'System notification' ||
      (message.includes('<') && message.includes('>') && 
       (message.includes('/') || message.includes('=')))) {
    return true;
  }
  
  // Check if message is too long
  if (message.length > 200) {
    return true;
  }
  
  return false;
}

/**
 * Create a safe replacement message based on notification type
 * @param {number} id - The notification ID
 * @param {string} type - The notification type
 * @param {string} originalMessage - The original message
 * @returns {string} - A safe replacement message
 */
function createSafeMessage(id, type, originalMessage = '') {
  // Pokud je zpráva prázdná, rychle skončíme
  if (!originalMessage || typeof originalMessage !== 'string') {
    const typeMessages = {
      'success': `Reward received`,
      'info': `System notification`,
      'warning': `Action required`,
      'error': `Operation failed`
    };
    return typeMessages[type] || `System notification`;
  }
  
  // Převedeme na malá písmena pro konzistentní porovnávání
  const lowerMessage = originalMessage.toLowerCase();
  
  // Specifické přesné vzory pro nahrazení zcela nesmyslných notifikací
  if (originalMessage.includes('Notification #') ||
      originalMessage === 'System notification' ||
      originalMessage.includes('<!DOCTYPE') ||
      originalMessage.includes('<html')) {
    return generateRandomReward();
  }
  
  // Kontrola známých klíčových slov
  
  // Farming notifikace
  if (lowerMessage.includes('farm') || lowerMessage.includes('claimed') || lowerMessage.includes('claim')) {
    const tokenMatch = originalMessage.match(/(\d+(?:,\d+)*)\s*tokens?/i);
    if (tokenMatch) {
      return `Gained ${tokenMatch[1]} tokens from farming`;
    }
    return `Farming rewards collected`;
  }
  
  // Notifikace o převodu tokenů
  if (lowerMessage.includes('send') || lowerMessage.includes('sent') || 
      lowerMessage.includes('received') || lowerMessage.includes('transfer')) {
    const amountMatch = originalMessage.match(/(\d+(?:,\d+)*)\s*tokens?/i);
    if (amountMatch) {
      return lowerMessage.includes('received') 
        ? `Received ${amountMatch[1]} tokens` 
        : `Sent ${amountMatch[1]} tokens`;
    }
    return `Token transfer completed`;
  }
  
  // Wallet notifikace
  if (lowerMessage.includes('wallet') || lowerMessage.includes('ton')) {
    if (lowerMessage.includes('reward') || lowerMessage.includes('received')) {
      return `Wallet connection reward: 1,000 tokens`;
    }
    return `Wallet connected successfully`;
  }
  
  // Level up notifikace
  if (lowerMessage.includes('level')) {
    const levelMatch = originalMessage.match(/level\s*(\d+)/i);
    if (levelMatch) {
      return `Level up! You reached level ${levelMatch[1]}`;
    }
    return `Level up reward received`;
  }
  
  // Game notifikace
  if (lowerMessage.includes('game') || lowerMessage.includes('play')) {
    return `Game reward received`;
  }
  
  // Referral/Friend notifikace
  if (lowerMessage.includes('friend') || lowerMessage.includes('referral') || 
      lowerMessage.includes('invite') || lowerMessage.includes('commission')) {
    return `Referral reward received`;
  }
  
  // Pokud nic jiného nevyhovuje, použijeme obecný typ
  const typeMessages = {
    'success': `Operation successful`,
    'info': `System update`,
    'warning': `Action required`,
    'error': `Operation failed`
  };
  
  return typeMessages[type] || `System notification`;
}

/**
 * Generátor náhodných smysluplných zpráv pro nahrazení nesmyslných notifikací
 * @returns {string} Náhodná smysluplná zpráva
 */
function generateRandomReward() {
  const rewards = [
    "Daily login bonus: +50 tokens",
    "Achievement unlocked: +100 tokens",
    "Farming cycle completed",
    "Game reward: +75 tokens",
    "Weekly activity bonus",
    "Premium feature activated",
    "Special event reward",
    "Referral bonus received"
  ];
  return rewards[Math.floor(Math.random() * rewards.length)];
}

/**
 * Clean only recent notifications (last 1000) for better performance
 */
async function cleanRecentNotifications() {
  let connection;
  
  try {
    console.log('=== PizzaPenny Recent Notification Cleanup Tool ===\n');
    console.log(`Database: ${dbConfig.database}`);
    
    connection = await mysql.createConnection(dbConfig);
    console.log('Connected to database');
    
    // Get only most recent notifications (last 2000)
    const [rows] = await connection.execute(
      'SELECT id, message, type FROM notifications ORDER BY created_at DESC LIMIT 2000'
    );
    
    console.log(`Processing ${rows.length} recent notifications\n`);
    
    let fixed = 0;
    let deleted = 0;
    let unchanged = 0;
    
    // Process each notification
    for (const row of rows) {
      const { id, message, type } = row;
      
      // Check if message is empty or null
      if (!message) {
        await connection.execute('DELETE FROM notifications WHERE id = ?', [id]);
        console.log(`Deleted empty notification #${id}`);
        deleted++;
        continue;
      }
      
      // Check if message is problematic
      if (isProblematicMessage(message)) {
        const safeMessage = createSafeMessage(id, type, message);
        
        await connection.execute(
          'UPDATE notifications SET message = ? WHERE id = ?',
          [safeMessage, id]
        );
        
        console.log(`Fixed notification #${id}: "${message.substring(0, 30)}..." → "${safeMessage}"`);
        fixed++;
      } else {
        unchanged++;
      }
    }
    
    console.log('\n=== Cleanup Summary ===');
    console.log(`Total notifications processed: ${rows.length}`);
    console.log(`Fixed: ${fixed}`);
    console.log(`Deleted: ${deleted}`);
    console.log(`Unchanged: ${unchanged}`);
    console.log('\nNotification cleanup completed successfully!');
    
  } catch (error) {
    console.error('Error cleaning notifications:', error);
  } finally {
    if (connection) {
      await connection.end();
      console.log('\nDatabase connection closed');
    }
  }
}

// Run the function
cleanRecentNotifications().catch(console.error);