// routes/bridge.ts - Token Bridge API routes
import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { 
  getUnifiedBalance,
  bridgePzpnyToPhp,
  bridgePhpToPzpny,
  bridgeGameToBlockchain,
  getBridgeHistory,
  getBridgeStats,
  calculateBridgeFee
} from '../controllers/bridgeController';

const router = express.Router();

// Most bridge routes require authentication
// But game-to-blockchain is public for external calls

// AUTHENTICATED ROUTES (require token)
router.use(authenticateToken);

// Bridge Game PZPNY to Blockchain ₱ with mining (authenticated)
router.post('/game-to-blockchain', bridgeGameToBlockchain);

// Get unified balance (PZPNY + ₱)
router.get('/balance', getUnifiedBalance);

// Calculate bridge fee
router.post('/calculate-fee', calculateBridgeFee);

// Bridge PZPNY to ₱
router.post('/pzpny-to-php', bridgePzpnyToPhp);

// Bridge ₱ to PZPNY
router.post('/php-to-pzpny', bridgePhpToPzpny);

// Get bridge transaction history
router.get('/history', getBridgeHistory);

// Get bridge statistics
router.get('/stats', getBridgeStats);

export default router;