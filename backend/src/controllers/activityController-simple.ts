// simplified activity controller
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Placeholder routes for now
router.get('/recent', authenticateToken, (req, res) => {
  res.json({ success: true, data: [] });
});

router.get('/debug', authenticateToken, (req, res) => {
  res.json({ success: true, message: 'Debug info' });
});

export default router;