// routes/user.ts
import { Router } from 'express';
import multer from 'multer';
import { 
  getProfile, 
  updateWalletAddress, 
  purchasePremium,
  getUserStats,
  getAccountSettings,
  updateAccountSettings,
  getSecuritySettings,
  updateSecuritySettings,
  disconnectSession,
  updateAvatarEmoji,
  getReferralStats,
  updateAvatar,
  uploadAvatar,
  claimLevelRewards,
  processAllLevelRewards,
  updateUsername
} from '../controllers/userController';
import { purchasePremiumStars } from '../controllers/shopStarsController';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Configure multer for avatar uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow only image files
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

router.get('/profile', rateLimiter, authenticateToken, getProfile);
router.get('/stats', authenticateToken, getUserStats);
router.post('/wallet', rateLimiter, authenticateToken, updateWalletAddress);
router.post('/premium', rateLimiter, authenticateToken, purchasePremium);
router.post('/premium-stars', rateLimiter, authenticateToken, purchasePremiumStars);

// Account settings routes
router.get('/settings', authenticateToken, getAccountSettings);
router.put('/settings', authenticateToken, updateAccountSettings);

// Security & privacy routes
router.get('/security', authenticateToken, getSecuritySettings);
router.put('/security', authenticateToken, updateSecuritySettings);
router.delete('/session/:sessionId', authenticateToken, disconnectSession);

// Avatar routes
router.post('/update-avatar', authenticateToken, updateAvatarEmoji);
router.post('/upload-avatar', authenticateToken, (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ 
          success: false, 
          message: 'File size too large. Maximum size is 2MB.' 
        });
      }
      if (err.message === 'Only image files are allowed') {
        return res.status(400).json({ 
          success: false, 
          message: 'Only image files (JPEG, PNG, GIF, WebP) are allowed.' 
        });
      }
      return res.status(400).json({ 
        success: false, 
        message: err.message || 'File upload failed' 
      });
    }
    next();
  });
}, uploadAvatar);
router.put('/avatar', authenticateToken, updateAvatar);

// Referral stats
router.get('/referral-stats', authenticateToken, getReferralStats);

// Username update
router.put('/username', authenticateToken, updateUsername);

// Level rewards routes
router.post('/claim-level-rewards', authenticateToken, claimLevelRewards);
// Level rewards routes (admin only)
router.post('/process-all-level-rewards', authenticateToken, processAllLevelRewards);

export default router;