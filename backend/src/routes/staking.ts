// routes/staking.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as stakingController from '../controllers/stakingController';

const router = Router();

router.get('/my-stakes', authenticateToken, stakingController.getUserStakes);
router.get('/stats', authenticateToken, stakingController.getStakingStats);
router.post('/create', authenticateToken, stakingController.createStake);
router.get('/pools', authenticateToken, stakingController.getStakingPools);
router.post('/claim', authenticateToken, stakingController.claimRewards);
router.post('/:stakeId/claim', authenticateToken, stakingController.claimStakeReward);

export default router;