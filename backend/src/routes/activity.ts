// routes/activity.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { getActivity } from '../controllers/activityController';

const router = Router();

router.get('/recent', authenticateToken, getActivity);
router.get('/all', authenticateToken, getActivity);

export default router;