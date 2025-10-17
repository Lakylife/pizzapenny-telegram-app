// routes/stats.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { getDailyStats, getTotalStats, getTodayPerformance, getTaskProgress, getWeeklyEarnings, getGlobalStats } from '../controllers/statsController';

const router = Router();

router.get('/daily', authenticateToken, getDailyStats);
router.get('/total', authenticateToken, getTotalStats);
router.get('/today-performance', authenticateToken, getTodayPerformance);
router.get('/task-progress/:taskId', authenticateToken, getTaskProgress);
router.get('/weekly-earnings', authenticateToken, getWeeklyEarnings);
router.get('/global', authenticateToken, getGlobalStats);

export default router;