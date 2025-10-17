// backend/src/routes/shop-stars.ts
import { Router } from 'express';
import { 
  getMarketStatsStars,
  getListingsStars,
  createListingStars,
  purchaseTokensStars,
  getUserListingsStars,
  cancelListingStars
} from '../controllers/shopStarsController';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Public routes
router.get('/stats-stars', getMarketStatsStars);
router.get('/listings-stars', getListingsStars);

// Protected routes
router.post('/listings-stars', rateLimiter, authenticateToken, createListingStars);
router.post('/purchase-stars', rateLimiter, authenticateToken, purchaseTokensStars);
router.get('/my-listings-stars', authenticateToken, getUserListingsStars);
router.delete('/listings-stars/:listingId', rateLimiter, authenticateToken, cancelListingStars);

export default router;