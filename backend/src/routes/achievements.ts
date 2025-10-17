// routes/achievements.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as achievementsController from '../controllers/achievementsController';

const router = Router();

router.get('/', authenticateToken, achievementsController.getAllAchievements);
router.get('/my', authenticateToken, achievementsController.getMyAchievements);

export default router;