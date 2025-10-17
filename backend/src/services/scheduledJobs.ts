// services/scheduledJobs.ts
import cron from 'node-cron';
import { processReferralCommissions } from './processReferralCommissions';
import { SeasonService } from './seasonService';
const cleanupInactiveUsers = require('../../cleanup-inactive-users');

export function initializeScheduledJobs() {
  // Process referral commissions every day at 2 AM
  cron.schedule('0 2 * * *', async () => {
    try {
      console.log('Starting daily referral commission processing...');
      const result = await processReferralCommissions();
      console.log('Referral commission processing completed:', result);
    } catch (error) {
      console.error('Error in scheduled referral commission processing:', error);
    }
  });

  // Process referral commissions every hour for recent earnings
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('Starting hourly referral commission check...');
      const result = await processReferralCommissions();
      if (result.processedReferrers > 0) {
        console.log('Hourly referral commissions processed:', result);
      }
    } catch (error) {
      console.error('Error in hourly referral commission check:', error);
    }
  });

  // Check for expired seasons every 10 minutes
  cron.schedule('*/10 * * * *', async () => {
    try {
      console.log('Checking for expired seasons...');
      await SeasonService.checkExpiredSeasons();
    } catch (error) {
      console.error('Error checking expired seasons:', error);
    }
  });

  // Cleanup inactive users without username daily at 3 AM
  cron.schedule('0 3 * * *', async () => {
    try {
      console.log('Starting daily inactive user cleanup...');
      await cleanupInactiveUsers();
      console.log('Inactive user cleanup completed');
    } catch (error) {
      console.error('Error in inactive user cleanup:', error);
    }
  });

  console.log('Scheduled jobs initialized (including season management and user cleanup)');
}