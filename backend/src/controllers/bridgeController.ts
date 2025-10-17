import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import axios from 'axios';

// BlockchainJS API configuration
const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';
const BLOCKCHAIN_WS_URL = process.env.BLOCKCHAIN_WS_URL || 'ws://localhost:2523';

interface BridgeConfig {
  exchange_rate: number;
  bridge_fee_percentage: number;
  min_bridge_amount: number;
  max_bridge_amount: number;
  bridge_enabled: boolean;
}

class BlockchainClient {
  private baseURL: string;

  constructor(baseURL: string = BLOCKCHAIN_API_URL) {
    this.baseURL = baseURL;
  }

  async checkApiAvailability(): Promise<boolean> {
    try {
      await axios.get(`${this.baseURL}/api/health`, { timeout: 5000 });
      return true;
    } catch (error) {
      console.error('Blockchain API health check failed:', error.message);
      return false;
    }
  }

  async getBalance(address: string): Promise<number> {
    try {
      const response = await axios.get(`${this.baseURL}/api/blockchain/address/${address}`);
      return response.data.accountBalance || response.data.balance || 0;
    } catch (error) {
      console.error('Error fetching blockchain balance:', error);
      return 0;
    }
  }

  async createTransaction(from: string, to: string, amount: number, privateKey: string): Promise<any> {
    try {
      const response = await axios.post(`${this.baseURL}/api/blockchain/bridge-quick`, {
        toAddress: to,
        amount: amount,
        feeAddress: from,
        feeAmount: 0,
        metadata: {
          type: 'bridge_transaction'
        },
        bridgeAuth: process.env.BRIDGE_AUTH_TOKEN || 'secure_bridge_auth_token_2024_pizzapenny'
      });
      return response.data;
    } catch (error) {
      throw new Error(`Blockchain transaction creation failed: ${error.message}`);
    }
  }

  async burnTokens(address: string, amount: number, privateKey: string): Promise<any> {
    const burnAddress = '0000000000000000000000000000000000000000000000000000000000000000';
    try {
      return this.createTransaction(address, burnAddress, amount, privateKey);
    } catch (error) {
      throw new Error(`Blockchain burn operation failed: ${error.message}`);
    }
  }

  async getTransactionStatus(txHash: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseURL}/api/transaction/${txHash}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching transaction status:', error);
      return null;
    }
  }

  async calculateFee(fromAddress: string, toAddress: string, amount: number, priority?: number): Promise<number> {
    try {
      console.log(`[BRIDGE] Calculating fee for ${amount} tokens from ${fromAddress} to ${toAddress}`);
      const response = await axios.post(`${this.baseURL}/api/blockchain/calculate-fee`, {
        fromAddress: fromAddress,
        toAddress: toAddress,
        amount: amount,
        priority: priority || 1.0
      }, {
        timeout: 10000
      });
      console.log(`[BRIDGE] Fee calculation response:`, response.data);
      return response.data.fee || 0.05;
    } catch (error: any) {
      console.error(`[BRIDGE] Fee calculation failed:`, {
        error: error.message,
        status: error.response?.status,
        data: error.response?.data,
        url: `${this.baseURL}/api/blockchain/calculate-fee`
      });
      const calculatedFee = Math.max(0.05, amount * 0.001);
      return Math.min(calculatedFee, 1.0);
    }
  }
}

const blockchainClient = new BlockchainClient();

export async function getBridgeConfig(): Promise<BridgeConfig> {
  const configs = await executeQuery('SELECT config_key, config_value FROM bridge_config');
  
  const configMap = new Map();
  for (const config of configs as any[]) {
    configMap.set(config.config_key, config.config_value);
  }

  return {
    exchange_rate: parseFloat(configMap.get('exchange_rate_pzpny_to_php') || '1.0'),
    bridge_fee_percentage: parseFloat(configMap.get('bridge_fee_percentage') || '0.5'),
    min_bridge_amount: parseFloat(configMap.get('min_bridge_amount') || '100'),
    max_bridge_amount: parseFloat(configMap.get('max_bridge_amount') || '1000000'),
    bridge_enabled: configMap.get('bridge_enabled') === 'true'
  };
}

export async function getUnifiedBalance(req: AuthRequest, res: Response) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const userId = req.user.id;
    
    const [users] = await executeQuery('SELECT tokens FROM users WHERE id = ?', [userId]);
    const phpBalance = (users as any)[0]?.tokens || 0;
    
    let pzpnyBalance = 0;
    const [walletInfo] = await executeQuery(`
      SELECT wallet_address 
      FROM user_blockchain_wallets 
      WHERE user_id = ? AND is_primary = TRUE
      LIMIT 1
    `, [userId]);
    const blockchainAddress = (walletInfo as any)[0]?.wallet_address;
    
    if (blockchainAddress) {
      pzpnyBalance = await blockchainClient.getBalance(blockchainAddress);
    }

    await executeQuery(`
      INSERT INTO unified_balances (user_id, pzpny_balance, php_balance) 
      VALUES (?, ?, ?) 
      ON DUPLICATE KEY UPDATE 
        pzpny_balance = VALUES(pzpny_balance),
        php_balance = VALUES(php_balance)
    `, [userId, pzpnyBalance, phpBalance]);

    const totalBalance = pzpnyBalance + phpBalance;

    res.json({
      success: true,
      balance: {
        pzpny: pzpnyBalance,
        php: phpBalance,
        total: totalBalance
      }
    });
  } catch (error) {
    console.error('Error getting unified balance:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get balance' 
    });
  }
}

export async function bridgePzpnyToPhp(req: AuthRequest, res: Response) {
  let connection: any = null;
  
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    connection = await getConnection();
    const userId = req.user.id;
    const { amount, blockchain_private_key } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid amount' 
      });
    }

    const config = await getBridgeConfig();
    
    if (!config.bridge_enabled) {
      return res.status(503).json({ 
        success: false, 
        message: 'Bridge system is currently disabled' 
      });
    }

    if (amount < config.min_bridge_amount || amount > config.max_bridge_amount) {
      return res.status(400).json({ 
        success: false, 
        message: `Amount must be between ${config.min_bridge_amount} and ${config.max_bridge_amount}` 
      });
    }

    if (!(await blockchainClient.checkApiAvailability())) {
      return res.status(503).json({
        success: false,
        message: 'Blockchain service is currently unavailable'
      });
    }

    await connection.beginTransaction();

    const [walletInfo] = await connection.execute(`
      SELECT wallet_address, api_secret 
      FROM user_blockchain_wallets 
      WHERE user_id = ? AND is_primary = TRUE
      LIMIT 1
    `, [userId]);
    
    const walletData = (walletInfo as any)[0];
    if (!walletData) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'No blockchain wallet found. Please create a wallet first.' 
      });
    }

    const blockchainBalance = await blockchainClient.getBalance(walletData.wallet_address);
    if (blockchainBalance < amount) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient PZPNY balance on blockchain' 
      });
    }

    const feeAmount = amount * (config.bridge_fee_percentage / 100);
    const finalPhpAmount = (amount - feeAmount) * config.exchange_rate;

    const [bridgeResult] = await connection.execute(`
      INSERT INTO token_bridge 
      (user_id, blockchain_address, pzpny_amount, php_amount, direction, status, exchange_rate, fee_amount) 
      VALUES (?, ?, ?, ?, 'PZPNY_TO_PHP', 'PENDING', ?, ?)
    `, [userId, walletData.wallet_address, amount, finalPhpAmount, config.exchange_rate, feeAmount]);

    const bridgeId = (bridgeResult as any).insertId;

    try {
      const burnTx = await blockchainClient.burnTokens(walletData.wallet_address, amount, blockchain_private_key);
      
      await connection.execute(
        'UPDATE token_bridge SET bridge_tx_hash = ? WHERE id = ?',
        [burnTx.hash, bridgeId]
      );

      await connection.execute(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [finalPhpAmount, userId]
      );

      await connection.commit();

      await createNotification(userId, 
        `Successfully bridged ${amount} PZPNY to ${finalPhpAmount.toFixed(2)} ₱`, 'success');

      res.json({
        success: true,
        bridge_id: bridgeId,
        transaction_hash: burnTx.hash,
        pzpny_amount: amount,
        php_amount: finalPhpAmount,
        fee_amount: feeAmount
      });

    } catch (blockchainError: any) {
      console.error('Blockchain operation failed:', {
        error: blockchainError.message,
        bridgeId,
        userId
      });
      
      await connection.execute(
        'UPDATE token_bridge SET status = "FAILED", error_message = ? WHERE id = ?',
        [blockchainError.message, bridgeId]
      );
      
      await connection.rollback();
      
      res.status(500).json({ 
        success: false, 
        message: 'Blockchain operation failed',
        bridge_id: bridgeId
      });
    }

  } catch (error: any) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error during rollback:', rollbackError);
      }
    }
    console.error('Error bridging PZPNY to PHP:', error);
    
    if (error.message?.includes('Queue limit reached')) {
      return res.status(503).json({ 
        success: false, 
        message: 'Server temporarily overloaded. Please try again in a moment.' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Bridge operation failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (connection) {
      try {
        connection.release();
      } catch (releaseError) {
        console.error('Error releasing connection:', releaseError);
      }
    }
  }
}

export async function bridgeGameToBlockchain(req: AuthRequest, res: Response) {
  let connection: any = null;
  
  try {
    if (!req.user || !req.user.id) {
      console.error('[BRIDGE] User not authenticated');
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const userId = req.user.id;
    const { amount, blockchain_address } = req.body;
    
    connection = await getConnection();
    
    console.log('[BRIDGE] Received bridge request:', {
      userId: userId,
      amount: amount,
      requestBody: req.body
    });
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid amount' 
      });
    }

    if (!(await blockchainClient.checkApiAvailability())) {
      return res.status(503).json({
        success: false,
        message: 'Blockchain service is currently unavailable'
      });
    }

    await connection.beginTransaction();

    const [users] = await connection.execute('SELECT tokens FROM users WHERE id = ?', [userId]);
    const user = (users as any)[0];
    
    if (!user || user.tokens < amount) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient game token balance' 
      });
    }
    
    const [walletInfo] = await connection.execute(`
      SELECT wallet_address, api_secret 
      FROM user_blockchain_wallets 
      WHERE user_id = ? AND is_primary = TRUE
      LIMIT 1
    `, [userId]);
    
    const walletData = (walletInfo as any)[0];
    if (!walletData) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'No blockchain wallet found. Please create a wallet first.' 
      });
    }

    const CREATOR_ADDRESS = '0024a6ec1c09f3de3108ad8b379471b3790305042d41e99f8b';
    const BRIDGE_POOL_ADDRESS = '00111111111111111111111111111111111111111111111111';
    const MINING_FEE = 0.05;

    await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ?',
      [amount, userId]
    );

    const [bridgeResult] = await connection.execute(`
      INSERT INTO token_bridge 
      (user_id, blockchain_address, pzpny_amount, php_amount, direction, status, exchange_rate, fee_amount, created_at) 
      VALUES (?, ?, ?, ?, 'GAME_TO_BLOCKCHAIN', 'PENDING', 1.0, ?, NOW())
    `, [userId, blockchain_address || walletData.wallet_address, amount - MINING_FEE, amount, MINING_FEE]);

    const bridgeId = (bridgeResult as any).insertId;

    try {
      console.log(`[BRIDGE] Starting mining operation for bridge ${bridgeId}:`, {
        amount: amount - MINING_FEE,
        toAddress: blockchain_address || walletData.wallet_address,
        feeAmount: MINING_FEE,
        userId: userId
      });
      
      console.log(`[BRIDGE] Creating REAL blockchain transaction`);
      console.log(`[BRIDGE] Bridge ID: ${bridgeId}, User: ${userId}, Amount: ${amount - MINING_FEE}`);
      
      const userTxResponse = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/bridge-quick`, {
        toAddress: blockchain_address || walletData.wallet_address,
        amount: amount - MINING_FEE,
        feeAddress: CREATOR_ADDRESS,
        feeAmount: MINING_FEE,
        metadata: {
          bridgeId: bridgeId,
          userId: userId,
          type: 'game_to_blockchain_bridge'
        }
      }, {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`[BRIDGE] Mining transaction response:`, {
        success: userTxResponse.data?.success,
        transactionHash: userTxResponse.data?.transactionHash,
        amount: amount - MINING_FEE,
        toAddress: blockchain_address || walletData.wallet_address
      });

      const blockchainResponse = userTxResponse;
      
      if (blockchainResponse.data && blockchainResponse.data.success) {
        await connection.execute(
          'UPDATE token_bridge SET bridge_tx_hash = ? WHERE id = ?',
          [blockchainResponse.data.transactionHash || 'pending', bridgeId]
        );

        await connection.commit();

        await createNotification(userId, 
          `Bridge transaction created! ${amount - MINING_FEE} ₱ waiting for mining confirmation (Fee: ${MINING_FEE} ₱)`, 'info');

        res.json({
          success: true,
          bridge_id: bridgeId,
          transaction_hash: blockchainResponse.data.transactionHash,
          amount_bridged: amount - MINING_FEE,
          mining_fee: MINING_FEE,
          creator_address: CREATOR_ADDRESS,
          status: 'pending',
          message: 'Blockchain bridge transaction created and waiting for mining'
        });

      } else {
        throw new Error('Blockchain transaction creation failed');
      }

    } catch (blockchainError: any) {
      console.error(`[BRIDGE] Mining operation failed for bridge ${bridgeId}:`, {
        error: blockchainError.message,
        status: blockchainError.response?.status,
        data: blockchainError.response?.data,
        url: `${BLOCKCHAIN_API_URL}/api/blockchain/bridge-quick`
      });
      
      if (blockchainError.response?.status === 404) {
        await connection.execute(
          'UPDATE token_bridge SET status = "FAILED", error_message = ? WHERE id = ?',
          ['Blockchain endpoint not found', bridgeId]
        );
        await connection.execute(
          'UPDATE users SET tokens = tokens + ? WHERE id = ?',
          [amount, userId]
        );
        await connection.commit();
        return res.status(503).json({
          success: false,
          message: 'Blockchain service unavailable. Tokens refunded.',
          bridge_id: bridgeId,
          debug_info: process.env.NODE_ENV === 'development' ? {
            error: 'Endpoint not found',
            status: 404
          } : undefined
        });
      }
      
      await connection.execute(
        'UPDATE token_bridge SET status = "FAILED", error_message = ? WHERE id = ?',
        [blockchainError.message, bridgeId]
      );
      
      await connection.execute(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [amount, userId]
      );
      
      await connection.commit();
      
      res.status(500).json({ 
        success: false, 
        message: 'Mining operation failed. Tokens refunded.',
        bridge_id: bridgeId,
        debug_info: process.env.NODE_ENV === 'development' ? {
          error: blockchainError.message,
          status: blockchainError.response?.status
        } : undefined
      });
    }

  } catch (error: any) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error during rollback:', rollbackError);
      }
    }
    console.error('Error bridging game to blockchain:', error);
    
    if (error.message?.includes('Queue limit reached')) {
      return res.status(503).json({ 
        success: false, 
        message: 'Server temporarily overloaded. Please try again in a moment.' 
      });
    }
    
    if (error.code === 'ER_LOCK_WAIT_TIMEOUT' || error.code === 'ER_LOCK_DEADLOCK') {
      return res.status(409).json({ 
        success: false, 
        message: 'Database conflict. Please try again.' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Bridge operation failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (connection) {
      try {
        connection.release();
      } catch (releaseError) {
        console.error('Error releasing connection:', releaseError);
      }
    }
  }
}

export async function bridgePhpToPzpny(req: AuthRequest, res: Response) {
  let connection: any = null;
  
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    connection = await getConnection();
    const userId = req.user.id;
    const { amount, target_blockchain_address } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid amount' 
      });
    }

    if (!(await blockchainClient.checkApiAvailability())) {
      return res.status(503).json({
        success: false,
        message: 'Blockchain service is currently unavailable'
      });
    }

    const config = await getBridgeConfig();
    
    if (!config.bridge_enabled) {
      return res.status(503).json({ 
        success: false, 
        message: 'Bridge system is currently disabled' 
      });
    }

    await connection.beginTransaction();

    const [users] = await connection.execute('SELECT tokens FROM users WHERE id = ?', [userId]);
    const user = (users as any)[0];
    
    if (!user || user.tokens < amount) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient ₱ balance' 
      });
    }

    const feeAmount = amount * (config.bridge_fee_percentage / 100);
    const finalPzpnyAmount = (amount - feeAmount) / config.exchange_rate;

    const [bridgeResult] = await connection.execute(`
      INSERT INTO token_bridge 
      (user_id, blockchain_address, pzpny_amount, php_amount, direction, status, exchange_rate, fee_amount) 
      VALUES (?, ?, ?, ?, 'PHP_TO_PZPNY', 'PENDING', ?, ?)
    `, [userId, target_blockchain_address, finalPzpnyAmount, amount, config.exchange_rate, feeAmount]);

    const bridgeId = (bridgeResult as any).insertId;

    await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ?',
      [amount, userId]
    );

    await connection.commit();

    await createNotification(userId, 
      `Successfully bridged ${amount} ₱ to ${finalPzpnyAmount.toFixed(8)} PZPNY`, 'success');

    res.json({
      success: true,
      bridge_id: bridgeId,
      php_amount: amount,
      pzpny_amount: finalPzpnyAmount,
      fee_amount: feeAmount,
      target_address: target_blockchain_address
    });

  } catch (error: any) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error during rollback:', rollbackError);
      }
    }
    console.error('Error bridging PHP to PZPNY:', error);
    
    if (error.message?.includes('Queue limit reached')) {
      return res.status(503).json({ 
        success: false, 
        message: 'Server temporarily overloaded. Please try again in a moment.' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Bridge operation failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (connection) {
      try {
        connection.release();
      } catch (releaseError) {
        console.error('Error releasing connection:', releaseError);
      }
    }
  }
}

export async function getBridgeHistory(req: AuthRequest, res: Response) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const userId = req.user.id;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const bridges = await executeQuery(`
      SELECT id, blockchain_address, pzpny_amount, php_amount, direction, status, 
             exchange_rate, fee_amount, bridge_tx_hash, created_at, completed_at, error_message
      FROM token_bridge 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `, [userId, limit, offset]);

    const formattedBridges = (bridges as any[]).map(bridge => ({
      ...bridge,
      pzpny_amount: parseFloat(bridge.pzpny_amount || '0'),
      php_amount: parseFloat(bridge.php_amount || '0'),
      exchange_rate: parseFloat(bridge.exchange_rate || '1'),
      fee_amount: parseFloat(bridge.fee_amount || '0')
    }));

    res.json({
      success: true,
      bridges: formattedBridges
    });
  } catch (error) {
    console.error('Error getting bridge history:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get bridge history' 
    });
  }
}

export async function calculateBridgeFee(req: AuthRequest, res: Response) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const { amount, direction, from_address, to_address } = req.body;
    console.log(`[BRIDGE] Fee calculation request:`, { amount, direction, from_address, to_address, userId: req.user.id });

    if (!amount || !direction) {
      return res.status(400).json({
        success: false,
        message: 'Amount and direction are required'
      });
    }

    if (!(await blockchainClient.checkApiAvailability())) {
      return res.status(503).json({
        success: false,
        message: 'Blockchain service is currently unavailable'
      });
    }

    const config = await getBridgeConfig();

    const bridgeFeeAmount = amount * (config.bridge_fee_percentage / 100);

    let blockchainFee = 0;
    if (from_address && to_address) {
      try {
        console.log(`[BRIDGE] Calculating blockchain fee for ${amount} tokens`);
        blockchainFee = await blockchainClient.calculateFee(from_address, to_address, amount);
        console.log(`[BRIDGE] Blockchain fee calculated: ${blockchainFee}`);
      } catch (error: any) {
        console.error(`[BRIDGE] Error calculating blockchain fee:`, {
          error: error.message,
          status: error.response?.status,
          data: error.response?.data
        });
        blockchainFee = 0.05;
      }
    }

    const totalFee = bridgeFeeAmount + blockchainFee;

    const result = {
      success: true,
      bridge_fee: bridgeFeeAmount,
      blockchain_fee: blockchainFee,
      total_fee: totalFee,
      final_amount: amount - totalFee,
      exchange_rate: config.exchange_rate
    };

    console.log(`[BRIDGE] Fee calculation result:`, result);
    res.json(result);
  } catch (error: any) {
    console.error(`[BRIDGE] Fee calculation failed:`, {
      error: error.message,
      stack: error.stack,
      userId: req.user?.id || 'unknown'
    });
    res.status(500).json({
      success: false,
      message: 'Failed to calculate bridge fee'
    });
  }
}

export async function getBridgeStats(req: AuthRequest, res: Response) {
  try {
    const [stats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_bridges,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed_bridges,
        SUM(CASE WHEN direction = 'PZPNY_TO_PHP' AND status = 'COMPLETED' THEN pzpny_amount ELSE 0 END) as total_pzpny_bridged,
        SUM(CASE WHEN direction = 'PHP_TO_PZPNY' AND status = 'COMPLETED' THEN php_amount ELSE 0 END) as total_php_bridged,
        AVG(CASE WHEN status = 'COMPLETED' THEN fee_amount ELSE 0 END) as avg_fee
      FROM token_bridge
    `);

    const config = await getBridgeConfig();

    res.json({
      success: true,
      stats: stats,
      config: config
    });
  } catch (error) {
    console.error('Error getting bridge stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get bridge stats' 
    });
  }
}