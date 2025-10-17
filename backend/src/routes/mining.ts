// routes/mining.ts - Enhanced Mobile Mining API routes with Blockchain Integration
import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { 
  startMining,
  stopMining,
  submitValidation,
  getMiningStatus,
  getMiningHistory,
  forceCleanupStaleSessions
} from '../controllers/mobileMininingController';
import { getConnection } from '../config/database';
import axios from 'axios';
import { logger } from '../utils/logger';

const router = express.Router();
const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';

// All mining routes require authentication
router.use(authenticateToken);

// ========== EXISTING ENDPOINTS ==========

// Start mining session
router.post('/start', startMining);

// Stop mining session
router.post('/stop', stopMining);

// Submit validation work
router.post('/validate', submitValidation);

// Get current mining status
router.get('/status', getMiningStatus);

// Get mining history
router.get('/history', getMiningHistory);

// Force cleanup stale sessions (admin endpoint)
router.post('/cleanup-stale', forceCleanupStaleSessions);

// ========== NEW BLOCKCHAIN INTEGRATION ENDPOINTS ==========

// Report hashrate to blockchain network
router.post('/report-hashrate', async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { hashRate } = req.body;
    
    if (!hashRate || hashRate <= 0) {
      return res.status(400).json({ 
        error: 'Valid hash rate is required' 
      });
    }

    // Get user's blockchain wallet
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address, api_secret, miner_id FROM user_blockchain_wallets WHERE user_id = ? AND is_primary = TRUE AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'NO_WALLET_FOUND',
        message: 'No blockchain wallet found. Please create or import a wallet first in the Wallet section.'
      });
    }

    const wallet = wallets[0] as any;
    
    // Report hashrate to blockchain
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/miner/report-hashrate`, {
      apiSecret: wallet.api_secret,
      minerAddress: wallet.wallet_address,
      hashRate
    });

    logger.info(`Hashrate reported for user ${userId}: ${hashRate} H/s`);
    res.json({
      success: true,
      message: 'Hashrate reported successfully',
      data: response.data,
      minerInfo: {
        address: wallet.wallet_address,
        minerID: wallet.miner_id
      }
    });
    
  } catch (error: any) {
    logger.error('Error reporting hashrate:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to report hashrate',
      details: error.response?.data || error.message
    });
  }
});

// Get mining candidate block
router.get('/candidate', async (req: any, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/pool/candidate`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching mining candidate:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch mining candidate' 
    });
  }
});

// Submit mined block
router.post('/submit-block', async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { blockData } = req.body;
    
    if (!blockData) {
      return res.status(400).json({ 
        error: 'Block data is required' 
      });
    }

    // Get user's blockchain wallet
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address FROM user_blockchain_wallets WHERE user_id = ? AND is_primary = TRUE AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'No blockchain wallet found' 
      });
    }

    const minerAddress = (wallets[0] as any).wallet_address;
    
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/pool/submit`, {
      blockData,
      minerAddress
    });

    logger.info(`Block submitted by user ${userId}: ${minerAddress}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error submitting block:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to submit block' 
    });
  }
});

// Perform blockchain mining (authenticated)
router.post('/mine-blockchain', async (req: any, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user's blockchain wallet
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address, api_secret, miner_id FROM user_blockchain_wallets WHERE user_id = ? AND is_primary = TRUE AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'No blockchain wallet found. Please create a wallet first.' 
      });
    }

    const wallet = wallets[0] as any;
    
    // Perform mining on blockchain
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/mine`, {
      minerAddress: wallet.wallet_address,
      apiSecret: wallet.api_secret
    });

    logger.info(`Blockchain mining completed by user ${userId}: ${wallet.wallet_address}`);
    res.json({
      success: true,
      message: 'Blockchain mining completed',
      data: response.data,
      minerInfo: {
        address: wallet.wallet_address,
        minerID: wallet.miner_id
      }
    });
    
  } catch (error: any) {
    logger.error('Error in blockchain mining:', error);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error || 'Blockchain mining failed',
      details: error.response?.data
    });
  }
});

// Get network mining stats
router.get('/network-stats', async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/stats`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching network stats:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch network statistics' 
    });
  }
});

// Get all miners information
router.get('/all-miners', async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/miners`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching miners info:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch miners information' 
    });
  }
});

// Get latest block for mobile clients
router.get('/latest-block', async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/mobile/latest-block`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching latest block:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch latest block' 
    });
  }
});

export default router;