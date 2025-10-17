// routes/verify.ts
import { Router } from 'express';
import { verify } from '../controllers/verifyController';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/', rateLimiter, verify);

export default router;