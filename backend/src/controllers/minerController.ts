// controllers/minerController.ts - Proper Miner Registration System
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getConnection } from '../config/database';
import axios from 'axios';

const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';

interface MinerRegistrationRequest {
  wallet_address: string;
  api_secret: string;
  miner_name?: string;
}

// Register as Miner (separate from wallet creation)
export async function registerMiner(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { wallet_address, api_secret, miner_name } = req.body as MinerRegistrationRequest;
    
    if (!wallet_address || !api_secret) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address and API secret are required'
      });
    }
    
    await connection.beginTransaction();
    
    // Check if user already has a miner registration
    const [existingMiner] = await connection.execute(`
      SELECT id, miner_id, status FROM miners 
      WHERE user_id = ? AND status = 'active'
    `, [userId]);
    
    if ((existingMiner as any).length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'User already has an active miner registration'
      });
    }
    
    // Verify wallet belongs to user
    const [walletCheck] = await connection.execute(`
      SELECT id FROM user_blockchain_wallets 
      WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE
    `, [userId, wallet_address]);
    
    if (!(walletCheck as any).length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Wallet not found or does not belong to user'
      });
    }
    
    // Generate Miner ID from blockchain
    try {
      const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/miner/register`, {
        minerAddress: wallet_address,
        apiSecret: api_secret
      });
      
      const minerID = response.data.minerID;
      
      // Register miner in database
      await connection.execute(`
        INSERT INTO miners 
        (user_id, wallet_address, miner_id, miner_name, api_secret, status, created_at) 
        VALUES (?, ?, ?, ?, ?, 'active', NOW())
      `, [userId, wallet_address, minerID, miner_name || `Miner-${userId}`, api_secret]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: 'Successfully registered as miner',
        data: {
          minerID,
          wallet_address,
          miner_name: miner_name || `Miner-${userId}`,
          status: 'active'
        }
      });
      
    } catch (blockchainError: any) {
      await connection.rollback();
      console.error('Blockchain miner registration failed:', blockchainError);
      
      res.status(500).json({
        success: false,
        message: 'Failed to register with blockchain',
        error: blockchainError.response?.data?.error || blockchainError.message
      });
    }
    
  } catch (error) {
    await connection.rollback();
    console.error('Miner registration error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error during miner registration'
    });
  } finally {
    connection.release();
  }
}

// Get miner status
export async function getMinerStatus(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    
    const [minerData] = await connection.execute(`
      SELECT m.*, ubw.wallet_address, ubw.wallet_name 
      FROM miners m
      JOIN user_blockchain_wallets ubw ON m.wallet_address = ubw.wallet_address
      WHERE m.user_id = ? AND m.status = 'active'
    `, [userId]);
    
    if (!(minerData as any).length) {
      return res.json({
        success: true,
        is_miner: false,
        message: 'User is not registered as a miner'
      });
    }
    
    const miner = (minerData as any)[0];
    
    // Get mining stats from blockchain
    let blockchainStats = {
      totalRewards: 0,
      blocksMinedCount: 0,
      hashRate: 0,
      isActive: false
    };
    
    try {
      const statsResponse = await axios.get(`${BLOCKCHAIN_API_URL}/api/miner/${miner.wallet_address}/stats`);
      blockchainStats = statsResponse.data;
    } catch (error) {
      console.log('Could not fetch blockchain miner stats:', error);
    }
    
    res.json({
      success: true,
      is_miner: true,
      miner: {
        ...miner,
        ...blockchainStats
      }
    });
    
  } catch (error) {
    console.error('Get miner status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get miner status'
    });
  } finally {
    connection.release();
  }
}

// Start mining session
export async function startMining(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    
    // Check if user is registered miner
    const [minerData] = await connection.execute(`
      SELECT miner_id, wallet_address, api_secret 
      FROM miners 
      WHERE user_id = ? AND status = 'active'
    `, [userId]);
    
    if (!(minerData as any).length) {
      return res.status(400).json({
        success: false,
        message: 'User must register as miner first'
      });
    }
    
    const miner = (minerData as any)[0];
    
    // Start mining via blockchain API
    try {
      const response = await axios.post(`${BLOCKCHAIN_API_URL}/api/blockchain/mine`, {
        minerAddress: miner.wallet_address,
        apiSecret: miner.api_secret
      });
      
      res.json({
        success: true,
        message: 'Mining started successfully',
        data: response.data
      });
      
    } catch (blockchainError: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to start mining',
        error: blockchainError.response?.data?.error || blockchainError.message
      });
    }
    
  } catch (error) {
    console.error('Start mining error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  } finally {
    connection.release();
  }
}