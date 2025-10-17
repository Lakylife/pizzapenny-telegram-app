// backend/src/routes/stars.ts
import { Router } from 'express';
import { createStarsInvoice } from '../controllers/starsController';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Create Stars invoice
router.post('/create-invoice', rateLimiter, authenticateToken, createStarsInvoice);

export default router;