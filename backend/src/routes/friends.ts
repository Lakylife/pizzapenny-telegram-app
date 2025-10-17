// routes/friends.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as friendsController from '../controllers/friendsController';

const router = Router();

router.get('/', authenticateToken, friendsController.getFriends);
router.post('/invite', authenticateToken, friendsController.sendInvite);
router.get('/referrals', authenticateToken, friendsController.getReferrals);
router.get('/referral-stats', authenticateToken, friendsController.getReferralStats);
router.post('/claim-rewards', authenticateToken, friendsController.claimReferralRewards);

// Admin endpoint for manual processing
router.post('/process-commissions', authenticateToken, async (req, res) => {
  try {
    const { processReferralCommissions } = await import('../services/processReferralCommissions.js');
    const result = await processReferralCommissions();
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error processing commissions:', error);
    res.status(500).json({ success: false, message: 'Failed to process commissions' });
  }
});

export default router;