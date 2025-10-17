// routes/presale.ts
import { Router } from 'express';
import { 
  getPresaleStats,
  createPresaleTransaction,
  verifyPresalePayment
} from '../controllers/presaleController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Get presale statistics - public endpoint
router.get('/stats', getPresaleStats);

// Create presale transaction
router.post('/create-transaction', authenticateToken, createPresaleTransaction);

// Verify presale payment
router.post('/verify-payment', authenticateToken, verifyPresalePayment);

export default router;