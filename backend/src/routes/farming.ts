// routes/farming.ts
import { Router } from 'express';
import { 
  startFarming, 
  stopFarming, 
  claimRewards,
  getFarmingStatus 
} from '../controllers/farmingController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/status', authenticateToken, getFarmingStatus);
router.post('/start', authenticateToken, startFarming);
router.post('/stop', authenticateToken, stopFarming);
router.post('/claim', authenticateToken, claimRewards);

export default router;