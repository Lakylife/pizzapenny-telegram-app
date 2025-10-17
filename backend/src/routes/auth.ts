// routes/auth.ts
import { Router } from 'express';
import { login, logout, verify } from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Temporarily disabled rate limiting for auth endpoints to fix connection issues
router.post('/login', login);
router.post('/telegram', login);
router.post('/logout', authenticateToken, logout);
router.get('/verify', authenticateToken, verify);

export default router;