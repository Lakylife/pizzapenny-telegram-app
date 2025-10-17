// routes/validators.ts - Enhanced Validator Routes with Blockchain Integration
import express from 'express';
import { authenticateToken } from '../middleware/auth';
import * as validatorController from '../controllers/validatorController';
import { getConnection } from '../config/database';
import axios from 'axios';
import { logger } from '../utils/logger';

const router = express.Router();
const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';

// ========== EXISTING ENDPOINTS ==========

// Get user's validator status
router.get('/status', authenticateToken, validatorController.getValidatorStatus);

// Register as validator (NEW - separate registration process)
router.post('/register', authenticateToken, validatorController.registerValidator);

// Stake additional tokens
router.post('/stake', authenticateToken, validatorController.stakeTokens);

// ========== NEW BLOCKCHAIN INTEGRATION ENDPOINTS ==========

// Get blockchain validators list
router.get('/blockchain-validators', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/validators`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching blockchain validators:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch blockchain validators' 
    });
  }
});

// Get validator requirements from blockchain
router.get('/blockchain-requirements', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/validators/requirements`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching validator requirements:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch validator requirements' 
    });
  }
});

// Check if user's wallet is registered as validator on blockchain
router.get('/blockchain-status', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user's blockchain wallet
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address, api_secret FROM user_blockchain_wallets WHERE user_id = ? AND is_primary = TRUE AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'No blockchain wallet found. Please create a wallet first.' 
      });
    }

    const wallet = wallets[0] as any;
    
    // Check validator status on blockchain
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/validators`);
    const validators = response.data;
    
    // Find if this wallet address is a validator
    const isValidator = validators.some((validator: any) => 
      validator.address === wallet.wallet_address
    );
    
    res.json({
      success: true,
      walletAddress: wallet.wallet_address,
      isBlockchainValidator: isValidator,
      validatorsList: validators
    });
    
  } catch (error: any) {
    logger.error('Error checking blockchain validator status:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to check blockchain validator status' 
    });
  }
});

// Get user's staking balance and rewards
router.get('/staking-balance', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    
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

    const walletAddress = (wallets[0] as any).wallet_address;
    
    // Get balance from blockchain
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${walletAddress}`);
    
    res.json({
      success: true,
      walletAddress,
      balance: response.data.balance || 0,
      stakingEligible: (response.data.balance || 0) >= 10,
      addressInfo: response.data
    });
    
  } catch (error: any) {
    logger.error('Error fetching staking balance:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch staking balance' 
    });
  }
});

// Perform validator mining with staking benefits
router.post('/mine-with-stake', authenticateToken, async (req: any, res) => {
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
    
    // Check balance for staking eligibility
    const balanceResponse = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${wallet.wallet_address}`);
    const balance = balanceResponse.data.balance || 0;
    
    if (balance < 10) {
      return res.status(400).json({ 
        error: 'Minimum 10 tokens required for validator mining benefits' 
      });
    }
    
    // Perform mining with validator benefits
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/mine`, {
      minerAddress: wallet.wallet_address,
      apiSecret: wallet.api_secret
    });

    logger.info(`Validator mining completed by user ${userId}: ${wallet.wallet_address} (balance: ${balance})`);
    res.json({
      success: true,
      message: 'Validator mining completed with staking benefits',
      data: response.data,
      stakingInfo: {
        balance,
        stakingTier: balance >= 500 ? 'Premium' : balance >= 100 ? 'Advanced' : balance >= 50 ? 'Standard' : 'Basic',
        benefits: balance >= 500 ? 'Difficulty -10' : balance >= 100 ? 'Difficulty -2' : balance >= 50 ? 'Difficulty -1' : 'Basic mining access'
      },
      minerInfo: {
        address: wallet.wallet_address,
        minerID: wallet.miner_id
      }
    });
    
  } catch (error: any) {
    logger.error('Error in validator mining:', error);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error || 'Validator mining failed',
      details: error.response?.data
    });
  }
});

export default router;