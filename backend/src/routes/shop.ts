// routes/shop.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import {
  getMarketStats,
  getListings,
  createListing,
  purchaseTokens,
  getUserListings,
  cancelListing
} from '../controllers/shopController';

const router = Router();

// Get market statistics
router.get('/stats', getMarketStats);

// Get all active listings
router.get('/listings', getListings);

// Get user's listings (protected)
router.get('/my-listings', authenticateToken, getUserListings);

// Create a new listing (protected)
router.post('/listings', authenticateToken, createListing);

// Purchase tokens from a listing (protected)
router.post('/purchase', authenticateToken, purchaseTokens);

// Cancel a listing (protected)
router.delete('/listings/:listingId', authenticateToken, cancelListing);

export default router;
