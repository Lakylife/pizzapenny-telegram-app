// routes/blockchain.ts - Comprehensive Blockchain API proxy routes
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { getConnection } from '../config/database';
import axios from 'axios';
import { logger } from '../utils/logger';

const router = Router();

// Blockchain API URL - Updated to use correct port and configuration
const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';

// Get pending transactions for a wallet address
router.get('/pending-transactions', authenticateToken, async (req, res) => {
  try {
    const { address } = req.query;
    
    // Get all pending transactions from blockchain
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/pending-transactions`);
    const allPendingTxs = response.data || [];
    
    // If address is provided, filter for that address
    if (address) {
      const addressPendingTxs = allPendingTxs.filter((tx: any) => {
        // Check if address is in outputs
        const isRecipient = tx.outputs && tx.outputs.some((output: any) => 
          output.recipientAddress === address
        );
        return isRecipient;
      });
      
      return res.json(addressPendingTxs);
    }
    
    // Return all pending transactions
    res.json(allPendingTxs);
    
  } catch (error: any) {
    console.error('Error fetching pending transactions:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch pending transactions',
      error: error.message 
    });
  }
});

// Get transaction status
router.get('/transaction/:txId', authenticateToken, async (req, res) => {
  try {
    const { txId } = req.params;
    
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/transaction/${txId}`);
    res.json(response.data);
    
  } catch (error: any) {
    console.error('Error fetching transaction status:', error);
    res.status(error.response?.status || 500).json({ 
      success: false, 
      message: 'Failed to fetch transaction status',
      error: error.message 
    });
  }
});

// Get blockchain info
router.get('/info', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/info`);
    res.json(response.data);
    
  } catch (error: any) {
    console.error('Error fetching blockchain info:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch blockchain info',
      error: error.message 
    });
  }
});

// Get address balance and info
router.get('/address/:address', authenticateToken, async (req, res) => {
  try {
    const { address } = req.params;
    
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${address}`);
    res.json(response.data);
    
  } catch (error: any) {
    console.error('Error fetching address info:', error);
    res.status(error.response?.status || 500).json({ 
      success: false, 
      message: 'Failed to fetch address info',
      error: error.message 
    });
  }
});

// Get blockchain blocks
router.get('/blocks', authenticateToken, async (req, res) => {
  try {
    const { page, limit } = req.query;
    
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/blocks`, {
      params: { page, limit }
    });
    res.json(response.data);
    
  } catch (error: any) {
    console.error('Error fetching blocks:', error);
    res.status(error.response?.status || 500).json({ 
      success: false, 
      message: 'Failed to fetch blocks',
      error: error.message 
    });
  }
});

// Get blockchain stats
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/stats`);
    res.json(response.data);
    
  } catch (error: any) {
    console.error('Error fetching blockchain stats:', error);
    res.status(error.response?.status || 500).json({ 
      success: false, 
      message: 'Failed to fetch blockchain stats',
      error: error.message 
    });
  }
});

// Get P token balance for a wallet address
router.get('/balance', authenticateToken, async (req, res) => {
  try {
    const { address } = req.query;
    
    if (!address) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address is required'
      });
    }
    
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/wallet/balance`, {
      params: { address }
    });
    
    res.json({
      success: true,
      data: {
        balance: response.data.balance || 0,
        address: address
      }
    });
    
  } catch (error: any) {
    console.error('Error fetching P token balance:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch P token balance',
      error: error.message 
    });
  }
});

// Manual mining endpoint for validators/miners
router.post('/mine-now', authenticateToken, async (req: any, res) => {
  const userId = req.user.userId;
  
  try {
    // Get user's blockchain address
    const connection = await getConnection();
    const [users] = await connection.execute(
      'SELECT blockchain_address, tokens FROM users WHERE id = ?',
      [userId]
    );
    
    if (!users[0] || !users[0].blockchain_address) {
      return res.status(400).json({ 
        error: 'No blockchain address found. Please create a blockchain wallet first.' 
      });
    }
    
    const userAddress = users[0].blockchain_address;
    const userBalance = parseFloat(users[0].tokens) || 0;
    
    // Check minimum balance for mining (optional)
    if (userBalance < 10) {
      return res.status(400).json({ 
        error: 'Minimum 10 tokens required for mining privileges' 
      });
    }
    
    // Call blockchain mining endpoint
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/mine-now`, {
      minerAddress: userAddress
    });
    
    res.json({
      success: true,
      message: 'Mining operation completed',
      data: response.data,
      miner: userAddress
    });
    
  } catch (error: any) {
    console.error('Mining operation error:', error);
    
    if (error.response) {
      res.status(error.response.status).json({
        error: error.response.data?.error || 'Mining operation failed',
        details: error.response.data
      });
    } else {
      res.status(500).json({ 
        error: 'Failed to connect to blockchain mining service' 
      });
    }
  }
});

// Get mining/staking options
router.get('/mining-options', authenticateToken, async (req, res) => {
  try {
    res.json({
      success: true,
      options: {
        mining: {
          name: 'Proof of Work Mining',
          description: 'Mine pending transactions to earn rewards',
          requirements: {
            minimum_balance: 10,
            recommended_stake: 100,
            difficulty_reduction: 'stake amount / 50'
          },
          rewards: {
            block_reward: 114,
            transaction_fees: 'variable',
            halving_interval: 197235
          }
        },
        staking: {
          name: 'Proof of Stake Benefits', 
          description: 'Stake tokens to reduce mining difficulty',
          tiers: [
            { amount: 10, benefit: 'Basic mining access' },
            { amount: 50, benefit: 'Difficulty -1' },
            { amount: 100, benefit: 'Difficulty -2' },
            { amount: 500, benefit: 'Difficulty -10' }
          ]
        }
      }
    });
  } catch (error: any) {
    console.error('Mining options error:', error);
    res.status(500).json({ error: 'Failed to get mining options' });
  }
});

// ========== NEW COMPREHENSIVE BLOCKCHAIN API ENDPOINTS ==========

// Wallet management endpoints
router.post('/wallet/create', authenticateToken, async (req: any, res) => {
  try {
    const { passphrase } = req.body;
    
    if (!passphrase) {
      return res.status(400).json({ error: 'Passphrase is required' });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/wallet/create`, {
      passphrase
    }, {
      timeout: 15000,
      headers: { 'Content-Type': 'application/json' }
    });

    logger.info(`Blockchain wallet created for user ${req.user.userId}: ${response.data.address}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Blockchain wallet creation error:', error);
    
    if (error.response?.status === 429) {
      res.status(429).json({ 
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: error.response.data?.retryAfter || 60
      });
    } else {
      res.status(error.response?.status || 500).json({ 
        error: error.response?.data?.error || 'Failed to create blockchain wallet' 
      });
    }
  }
});

router.post('/wallet/retrieve', authenticateToken, async (req: any, res) => {
  try {
    const { address, passphrase } = req.body;
    
    if (!address || !passphrase) {
      return res.status(400).json({ error: 'Address and passphrase are required' });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/wallet/retrieve`, {
      address,
      passphrase
    }, {
      timeout: 15000,
      headers: { 'Content-Type': 'application/json' }
    });

    logger.info(`Blockchain wallet retrieved for user ${req.user.userId}: ${address}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Blockchain wallet retrieval error:', error);
    
    if (error.response?.status === 429) {
      res.status(429).json({ 
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: error.response.data?.retryAfter || 60
      });
    } else if (error.response?.status === 404) {
      res.status(404).json({ error: 'Wallet not found or invalid credentials' });
    } else {
      res.status(error.response?.status || 500).json({ 
        error: error.response?.data?.error || 'Failed to retrieve blockchain wallet' 
      });
    }
  }
});

// Advanced mining endpoints
router.get('/miners', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/miners`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching miners:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch miners information' 
    });
  }
});

router.get('/mining/pool/candidate', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/pool/candidate`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching mining candidate:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch mining candidate block' 
    });
  }
});

router.post('/mining/report-hashrate', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { hashRate, minerAddress, apiSecret } = req.body;
    
    if (!hashRate || !minerAddress || !apiSecret) {
      return res.status(400).json({ 
        error: 'Hash rate, miner address, and API secret are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/miner/report-hashrate`, {
      apiSecret,
      minerAddress,
      hashRate
    });

    logger.info(`Hashrate reported for user ${userId}: ${hashRate} H/s`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error reporting hashrate:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to report hashrate' 
    });
  }
});

router.post('/mining/submit-block', authenticateToken, async (req: any, res) => {
  try {
    const { blockData, minerAddress } = req.body;
    
    if (!blockData || !minerAddress) {
      return res.status(400).json({ 
        error: 'Block data and miner address are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/pool/submit`, {
      blockData,
      minerAddress
    });

    logger.info(`Block submitted by user ${req.user.userId}: ${minerAddress}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error submitting block:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to submit block' 
    });
  }
});

// Transaction endpoints
router.post('/transaction/create', authenticateToken, async (req: any, res) => {
  try {
    const { fromAddress, toAddress, amount, privateKey } = req.body;
    
    if (!fromAddress || !toAddress || !amount || !privateKey) {
      return res.status(400).json({ 
        error: 'From address, to address, amount, and private key are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/transaction/create`, {
      fromAddress,
      toAddress,
      amount,
      privateKey
    });

    logger.info(`Transaction created by user ${req.user.userId}: ${fromAddress} -> ${toAddress}, ${amount} ₱`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error creating transaction:', error);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error || 'Failed to create transaction' 
    });
  }
});

router.post('/transaction/calculate-fee', authenticateToken, async (req, res) => {
  try {
    const { fromAddress, toAddress, amount } = req.body;
    
    if (!fromAddress || !toAddress || !amount) {
      return res.status(400).json({ 
        error: 'From address, to address, and amount are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/calculate-fee`, {
      fromAddress,
      toAddress,
      amount
    });

    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error calculating transaction fee:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to calculate transaction fee' 
    });
  }
});

router.get('/transaction/:txId/spv', authenticateToken, async (req, res) => {
  try {
    const { txId } = req.params;
    
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/spv/transaction/${txId}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error fetching SPV proof:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch SPV proof' 
    });
  }
});

// Bridge transactions
router.post('/bridge/quick', authenticateToken, async (req: any, res) => {
  try {
    const { toAddress, amount, feeAddress, feeAmount } = req.body;
    
    if (!toAddress || !amount) {
      return res.status(400).json({ 
        error: 'To address and amount are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/bridge-quick`, {
      toAddress,
      amount,
      feeAddress,
      feeAmount
    });

    logger.info(`Quick bridge transaction created by user ${req.user.userId}: ${amount} ₱ to ${toAddress}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error creating quick bridge transaction:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to create bridge transaction' 
    });
  }
});

router.post('/bridge/standard', authenticateToken, async (req: any, res) => {
  try {
    const { toAddress, amount, feeAddress, feeAmount } = req.body;
    
    if (!toAddress || !amount) {
      return res.status(400).json({ 
        error: 'To address and amount are required' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/bridge-standard`, {
      toAddress,
      amount,
      feeAddress,
      feeAmount
    });

    logger.info(`Standard bridge transaction created by user ${req.user.userId}: ${amount} ₱ to ${toAddress}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error creating standard bridge transaction:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to create bridge transaction' 
    });
  }
});

// Validator endpoints
router.get('/validators', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/validators`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching validators:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch validators' 
    });
  }
});

router.get('/validators/requirements', authenticateToken, async (req, res) => {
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

// Network information
router.get('/network/info', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/network/info`);
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error fetching network info:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch network information' 
    });
  }
});

// JSON-RPC interface
router.post('/rpc', authenticateToken, async (req, res) => {
  try {
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/rpc`, req.body, {
      headers: { 'Content-Type': 'application/json' }
    });
    res.json(response.data);
  } catch (error: any) {
    logger.error('Error processing RPC request:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to process RPC request' 
    });
  }
});

// Enhanced mining with blockchain integration
router.post('/mine-with-auth', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { minerAddress, apiSecret } = req.body;
    
    if (!minerAddress || !apiSecret) {
      return res.status(400).json({ 
        error: 'Miner address and API secret are required' 
      });
    }

    // Verify user owns this miner address
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT id FROM user_blockchain_wallets WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE',
      [userId, minerAddress]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(403).json({ 
        error: 'You do not own this miner address' 
      });
    }

    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/mine`, {
      minerAddress,
      apiSecret
    });

    logger.info(`Authenticated mining completed by user ${userId}: ${minerAddress}`);
    res.json(response.data);
    
  } catch (error: any) {
    logger.error('Error in authenticated mining:', error);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error || 'Mining operation failed' 
    });
  }
});

// ========== ENHANCED TRANSACTION & BALANCE MANAGEMENT ==========

// Get comprehensive wallet balance with transaction history
router.get('/wallet/balance-detail/:address', authenticateToken, async (req: any, res) => {
  try {
    const { address } = req.params;
    const userId = req.user.userId;
    
    // Verify user owns this address
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT id, wallet_name FROM user_blockchain_wallets WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE',
      [userId, address]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(403).json({ 
        error: 'You do not own this wallet address' 
      });
    }

    const wallet = wallets[0] as any;
    
    // Get detailed address information from blockchain
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${address}`);
    
    res.json({
      success: true,
      walletInfo: {
        address,
        name: wallet.wallet_name,
        ...response.data
      }
    });
    
  } catch (error: any) {
    logger.error('Error fetching wallet balance detail:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch wallet balance details' 
    });
  }
});

// Send transaction between wallets
router.post('/transaction/send', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { fromAddress, toAddress, amount, message } = req.body;
    
    if (!fromAddress || !toAddress || !amount || amount <= 0) {
      return res.status(400).json({ 
        error: 'From address, to address, and positive amount are required' 
      });
    }

    // Get sender wallet with private key
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT api_secret FROM user_blockchain_wallets WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE',
      [userId, fromAddress]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(403).json({ 
        error: 'You do not own the sender address' 
      });
    }

    const senderWallet = wallets[0] as any;
    
    // First calculate the fee
    const feeResponse = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/calculate-fee`, {
      fromAddress,
      toAddress,
      amount
    });
    
    const estimatedFee = feeResponse.data.fee || 0;
    
    // Create transaction using bridge (will auto-mine)
    const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/bridge-standard`, {
      toAddress,
      amount,
      feeAddress: fromAddress, // Self-pay fee
      feeAmount: estimatedFee
    });

    logger.info(`Transaction sent by user ${userId}: ${fromAddress} -> ${toAddress}, ${amount} ₱`);
    res.json({
      success: true,
      message: 'Transaction sent successfully',
      transactionHash: response.data.hash || response.data.transactionHash,
      fee: estimatedFee,
      data: response.data
    });
    
  } catch (error: any) {
    logger.error('Error sending transaction:', error);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error || 'Failed to send transaction',
      details: error.response?.data
    });
  }
});

// Get transaction history with pagination
router.get('/wallet/:address/transactions', authenticateToken, async (req: any, res) => {
  try {
    const { address } = req.params;
    const { limit = 25, offset = 0 } = req.query;
    const userId = req.user.userId;
    
    // Verify user owns this address
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT id FROM user_blockchain_wallets WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE',
      [userId, address]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(403).json({ 
        error: 'You do not own this wallet address' 
      });
    }
    
    // Get address info with transaction history
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${address}`);
    
    res.json({
      success: true,
      address,
      balance: response.data.balance || 0,
      transactions: response.data.transactions || [],
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
    
  } catch (error: any) {
    logger.error('Error fetching transaction history:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch transaction history' 
    });
  }
});

// Sync all wallet balances for user
router.post('/wallet/sync-balances', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    
    // Get all user's blockchain wallets
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address, wallet_name FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'No blockchain wallets found' 
      });
    }

    const balanceResults = [];
    
    // Fetch balance for each wallet
    for (const wallet of wallets as any[]) {
      try {
        const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/address/${wallet.wallet_address}`);
        balanceResults.push({
          address: wallet.wallet_address,
          name: wallet.wallet_name,
          balance: response.data.balance || 0,
          transactionCount: response.data.transactions?.length || 0
        });
      } catch (error) {
        logger.warn(`Failed to fetch balance for ${wallet.wallet_address}:`, error);
        balanceResults.push({
          address: wallet.wallet_address,
          name: wallet.wallet_name,
          balance: 0,
          error: 'Failed to fetch balance'
        });
      }
    }
    
    const totalBalance = balanceResults.reduce((sum, wallet) => sum + (wallet.balance || 0), 0);
    
    res.json({
      success: true,
      totalBalance,
      wallets: balanceResults,
      syncTimestamp: new Date().toISOString()
    });
    
  } catch (error: any) {
    logger.error('Error syncing wallet balances:', error);
    res.status(500).json({ 
      error: 'Failed to sync wallet balances' 
    });
  }
});

// Get all pending transactions for user's wallets
router.get('/wallet/pending-transactions', authenticateToken, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    
    // Get all user's wallet addresses
    const connection = await getConnection();
    const [wallets] = await connection.execute(
      'SELECT wallet_address FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );
    connection.release();

    if (!Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ 
        error: 'No blockchain wallets found' 
      });
    }

    const userAddresses = (wallets as any[]).map(w => w.wallet_address);
    
    // Get all pending transactions
    const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/blockchain/pending-transactions`);
    const allPendingTxs = response.data || [];
    
    // Filter for user's addresses
    const userPendingTxs = allPendingTxs.filter((tx: any) => {
      // Check if user is involved in this transaction
      const isRecipient = tx.outputs && tx.outputs.some((output: any) => 
        userAddresses.includes(output.recipientAddress)
      );
      return isRecipient;
    });
    
    res.json({
      success: true,
      pendingTransactions: userPendingTxs,
      count: userPendingTxs.length
    });
    
  } catch (error: any) {
    logger.error('Error fetching user pending transactions:', error);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch pending transactions' 
    });
  }
});

export default router;