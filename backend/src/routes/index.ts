// routes/index.ts
import { Router } from 'express';
import authRoutes from './auth';
import activityRoutes from "./activity";
import userRoutes from './user';
import farmingRoutes from './farming';
import stakingRoutes from './staking';
import tasksRoutes from './tasks';
import friendsRoutes from './friends';
import leaderboardRoutes from './leaderboard';
import notificationsRoutes from './notifications';
import gamesRoutes from './games';
import tokensRoutes from './tokens';
import achievementsRoutes from './achievements';
import statsRoutes from './stats';
import presaleRoutes from './presale';
import shopRoutes from './shop';
import shopStarsRoutes from './shop-stars';
import verifyRoutes from './verify';
import debugRoutes from './debug';
import walletRoutes from './wallet';
import seasonsRoutes from './seasons';
import bridgeRoutes from './bridge';
import miningRoutes from './mining';
import blockchainRoutes from './blockchain';
import validatorRoutes from './validators';
import minerRoutes from './miners';
import starsRoutes from './stars';

export const router = Router();

router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/farming', farmingRoutes);
router.use('/staking', stakingRoutes);
router.use('/tasks', tasksRoutes);
router.use('/friends', friendsRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/games', gamesRoutes);
router.use('/tokens', tokensRoutes);
router.use('/achievements', achievementsRoutes);
router.use('/stats', statsRoutes);
router.use('/presale', presaleRoutes);
router.use('/shop', shopRoutes);
router.use('/shop', shopStarsRoutes);
router.use('/verify', verifyRoutes);
router.use('/activity', activityRoutes);
router.use('/debug', debugRoutes);
router.use('/wallet', walletRoutes);
router.use('/seasons', seasonsRoutes);
router.use('/bridge', bridgeRoutes);
router.use('/mining', miningRoutes);
router.use('/blockchain', blockchainRoutes);
router.use('/validators', validatorRoutes);
router.use('/miners', minerRoutes);
router.use('/stars', starsRoutes);

// Health check endpoint for monitoring
router.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});
