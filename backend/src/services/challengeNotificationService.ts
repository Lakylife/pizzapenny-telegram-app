// services/challengeNotificationService.ts
import { executeQuery, getConnection } from '../config/database';
import { notificationService } from './notificationService';

interface ChallengeNotification {
  type: 'daily' | 'achievement' | 'referral' | 'staking' | 'farming' | 'presale';
  title: string;
  content: string;
  icon: string;
}

const challengeTemplates: ChallengeNotification[] = [
  // Daily challenges
  { type: 'daily', title: '🎯 Daily Challenge', content: 'Complete 3 tasks today for a 500 token bonus!', icon: '🎯' },
  { type: 'daily', title: '🌅 Morning Boost', content: 'Start farming now for a 10% morning bonus!', icon: '🌅' },
  { type: 'daily', title: '🏃 Task Marathon', content: 'Complete all daily tasks in the next hour for 2x rewards!', icon: '🏃' },
  
  // Achievement challenges
  { type: 'achievement', title: '🏆 Achievement Alert', content: "You're 1 task away from unlocking 'Task Master'!", icon: '🏆' },
  { type: 'achievement', title: '⭐ Level Up Soon', content: 'Only 200 XP until level up! Complete a task now.', icon: '⭐' },
  { type: 'achievement', title: '🎖️ Special Achievement', content: 'Invite 2 more friends to unlock the Social Butterfly achievement!', icon: '🎖️' },
  
  // Referral challenges
  { type: 'referral', title: '👥 Referral Bonus', content: 'Invite a friend today for 1,000 bonus tokens!', icon: '👥' },
  { type: 'referral', title: '🎁 Double Referral', content: 'Next 3 hours: Get 2x rewards for each new referral!', icon: '🎁' },
  { type: 'referral', title: '🚀 Referral Race', content: 'Top referrer today gets 10,000 bonus tokens!', icon: '🚀' },
  
  // Staking challenges
  { type: 'staking', title: '💎 Staking Special', content: 'Stake now for +5% APY bonus this week!', icon: '💎' },
  { type: 'staking', title: '🔒 Long-term Bonus', content: '12-month stakes get extra 15% APY today only!', icon: '🔒' },
  { type: 'staking', title: '💰 Stake & Earn', content: 'Stake 10,000+ tokens for instant 500 token reward!', icon: '💰' },
  
  // Farming challenges
  { type: 'farming', title: '🌾 Farming Frenzy', content: 'Start farming in the next hour for 1.5x rewards!', icon: '🌾' },
  { type: 'farming', title: '⏰ Perfect Timing', content: 'Claim your farming rewards now for a surprise bonus!', icon: '⏰' },
  { type: 'farming', title: '🔥 Hot Streak', content: 'Keep farming for 7 days straight to unlock mega rewards!', icon: '🔥' },
  
  // Presale challenges
  { type: 'presale', title: '💸 Presale Bonus', content: 'Buy presale tokens today for 10% extra tokens!', icon: '💸' },
  { type: 'presale', title: '🎯 Limited Offer', content: 'Next 100 TON invested gets 15% bonus tokens!', icon: '🎯' },
  { type: 'presale', title: '🏦 Investor Reward', content: 'Reach 50 TON total investment for exclusive NFT!', icon: '🏦' }
];

// Store interval ID for cleanup
let challengeIntervalId: NodeJS.Timeout | null = null;

export async function sendChallengeNotifications(): Promise<void> {
  console.log('Sending challenge notifications to users...');
  
  try {
    // Get all users with notifications enabled - use connection pooling correctly
    const connection = await getConnection();
    let users: any[] = [];
    
    try {
      const [rows] = await connection.execute(`
        SELECT id, level, is_premium, tokens, created_at 
        FROM users 
        WHERE notifications_enabled = TRUE
      `);
      users = rows as any[];
      console.log(`Found ${users.length} users with notifications enabled`);
    } catch (queryError) {
      console.error('Error querying users for challenge notifications:', queryError);
      throw queryError;
    } finally {
      connection.release();
    }
    
    // Process users in smaller batches to prevent overloading the system
    const batchSize = 50;
    for (let i = 0; i < users.length; i += batchSize) {
      const userBatch = users.slice(i, i + batchSize);
      
      // Process each user in the batch
      const promises = userBatch.map(async (user) => {
        try {
          // Select a random challenge based on user profile
          const challenge = selectChallengeForUser(user);
          
          if (challenge) {
            // Create notification with proper sanitization
            await notificationService.create(
              user.id,
              challenge,
              'info'
            );
          }
        } catch (error) {
          console.error(`Error creating challenge notification for user ${user.id}:`, error);
          // Continue with other users even if one fails
        }
      });
      
      // Wait for batch to complete before proceeding with next batch
      await Promise.all(promises);
    }
    
    console.log('Challenge notifications sent successfully');
  } catch (error) {
    console.error('Error sending challenge notifications:', error);
  }
}

function selectChallengeForUser(user: any): string | null {
  const challenges: string[] = [];
  
  // Add relevant challenges based on user profile
  if (user.level < 10) {
    // New users - focus on basic tasks and referrals
    challenges.push(...challengeTemplates.filter(c => c.type === 'daily' || c.type === 'referral').map(c => c.content));
  } else if (user.level < 30) {
    // Mid-level users - focus on achievements and staking
    challenges.push(...challengeTemplates.filter(c => c.type === 'achievement' || c.type === 'staking').map(c => c.content));
  } else {
    // High-level users - focus on presale and advanced features
    challenges.push(...challengeTemplates.filter(c => c.type === 'presale' || c.type === 'farming').map(c => c.content));
  }
  
  // Premium users get special challenges
  if (user.is_premium) {
    challenges.push('👑 Premium Exclusive: Complete any task for 3x rewards today!');
    challenges.push('💎 VIP Challenge: Refer a premium user for 5,000 bonus tokens!');
  }
  
  // Add time-based challenges
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 12) {
    challenges.push('🌅 Morning Special: Start farming now for 20% morning bonus!');
  } else if (hour >= 18 && hour < 22) {
    challenges.push('🌙 Evening Boost: Complete tasks now for 2x XP!');
  }
  
  // Return random challenge
  if (challenges.length === 0) return null;
  return challenges[Math.floor(Math.random() * challenges.length)];
}

// Schedule challenge notifications (call this from a cron job or server startup)
export async function scheduleChallengeNotifications(): Promise<void> {
  console.log('Setting up challenge notification schedule...');
  
  // Clear any existing interval to prevent memory leaks on server restarts
  if (challengeIntervalId) {
    clearInterval(challengeIntervalId);
    challengeIntervalId = null;
  }
  
  // Send notifications every 4 hours
  challengeIntervalId = setInterval(async () => {
    console.log('Challenge notification interval triggered');
    await sendChallengeNotifications();
  }, 4 * 60 * 60 * 1000); // 4 hours
  
  // Send initial batch
  await sendChallengeNotifications();
  console.log('Initial challenge notifications sent, schedule is active');
}

// Stop the challenge notification schedule (useful for graceful shutdown)
export async function stopChallengeNotifications(): Promise<void> {
  if (challengeIntervalId) {
    clearInterval(challengeIntervalId);
    challengeIntervalId = null;
    console.log('Challenge notification schedule stopped');
  }
}

export const challengeNotificationService = {
  sendChallengeNotifications,
  scheduleChallengeNotifications,
  stopChallengeNotifications
};