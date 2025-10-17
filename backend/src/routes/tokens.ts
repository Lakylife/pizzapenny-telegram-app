// routes/tokens.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as tokensController from '../controllers/tokensController';

const router = Router();

router.post('/send', authenticateToken, tokensController.sendTokens);
router.get('/stats', authenticateToken, tokensController.getTokenStats);
router.get('/presale', authenticateToken, tokensController.getPresale);
router.post('/presale/participate', authenticateToken, tokensController.participateInPresale);
router.get('/presale/transaction/:transaction_id', authenticateToken, tokensController.checkPresaleTransaction);

// Token distribution routes
router.get('/distribution/campaigns', authenticateToken, tokensController.getDistributionCampaigns);
router.post('/distribution/campaigns', authenticateToken, tokensController.createDistributionCampaign);
router.post('/distribution/claim/:campaign_id', authenticateToken, tokensController.claimDistributionTokens);

export default router;