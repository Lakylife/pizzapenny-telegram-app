// routes/leaderboard.ts
import { Router } from 'express';
import * as leaderboardController from '../controllers/leaderboardController';

const router = Router();

// Public endpoints - no authentication required
router.get('/', leaderboardController.getLeaderboard);
router.get('/weekly', leaderboardController.getLeaderboard);

export default router;