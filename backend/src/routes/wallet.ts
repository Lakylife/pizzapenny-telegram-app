// routes/wallet.ts
import { Router } from 'express';
import { 
  connectWallet, 
  getWalletStatus, 
  createBlockchainWallet, 
  retrieveBlockchainWallet,
  getUserBlockchainWallets,
  updateWalletName,
  setPrimaryWallet,
  deleteWallet,
  updateWalletBalance,
  syncWalletBalances,
  getUnifiedBalance
} from '../controllers/walletController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.post('/connect', authenticateToken, connectWallet);
router.get('/status', authenticateToken, getWalletStatus);

// Blockchain wallet routes
router.post('/blockchain/create', authenticateToken, createBlockchainWallet);
router.post('/blockchain/retrieve', authenticateToken, retrieveBlockchainWallet);
router.get('/blockchain/list', authenticateToken, getUserBlockchainWallets);
router.put('/blockchain/rename', authenticateToken, updateWalletName);
router.put('/blockchain/set-primary', authenticateToken, setPrimaryWallet);
router.delete('/blockchain/delete', authenticateToken, deleteWallet);

// Balance synchronization routes
router.put('/blockchain/update-balance', authenticateToken, updateWalletBalance);
router.post('/blockchain/sync-balances', authenticateToken, syncWalletBalances);

// Unified balance display (shows both mini-app and blockchain balances)
router.get('/unified-balance', authenticateToken, getUnifiedBalance);

export default router;