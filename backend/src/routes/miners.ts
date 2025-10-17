// routes/miners.ts - Miner Routes for Telegram Mini App
import express from 'express';
import { authenticateToken } from '../middleware/auth';
import * as minerController from '../controllers/minerController';

const router = express.Router();

// Get user's miner status
router.get('/status', authenticateToken, minerController.getMinerStatus);

// Register as miner (NEW - separate registration process)
router.post('/register', authenticateToken, minerController.registerMiner);

// Start mining session
router.post('/start', authenticateToken, minerController.startMining);

export default router;