// controllers/validatorController.ts - Proper Validator Registration System
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getConnection } from '../config/database';
import axios from 'axios';

const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524';

interface ValidatorRegistrationRequest {
  wallet_address: string;
  api_secret: string;
  stake_amount: number;
  validator_name?: string;
}

// Register as Validator (separate from wallet creation)
export async function registerValidator(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { wallet_address, api_secret, stake_amount, validator_name } = req.body as ValidatorRegistrationRequest;
    
    if (!wallet_address || !api_secret || !stake_amount) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address, API secret, and stake amount are required'
      });
    }
    
    if (stake_amount < 10) {
      return res.status(400).json({
        success: false,
        message: 'Minimum stake amount is 10 ₱ tokens'
      });
    }
    
    await connection.beginTransaction();
    
    // Check if user already has a validator registration
    const [existingValidator] = await connection.execute(`
      SELECT id, validator_id, status FROM validators 
      WHERE user_id = ? AND status = 'active'
    `, [userId]);
    
    if ((existingValidator as any).length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'User already has an active validator registration'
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
    
    // Check user's ₱ token balance
    const [userBalance] = await connection.execute(`
      SELECT tokens FROM users WHERE id = ?
    `, [userId]);
    
    const currentBalance = (userBalance as any)[0]?.tokens || 0;
    if (currentBalance < stake_amount) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient balance. Required: ${stake_amount} ₱, Available: ${currentBalance} ₱`
      });
    }
    
    // Generate Validator ID (simplified version since blockchain endpoints may not exist yet)
    const validatorID = `V${Date.now()}${userId}`;
    
    // Debit stake amount from user
    await connection.execute(`
      UPDATE users SET tokens = tokens - ? WHERE id = ?
    `, [stake_amount, userId]);
    
    // Register validator in database
    await connection.execute(`
      INSERT INTO validators 
      (user_id, wallet_address, validator_id, validator_name, api_secret, stake_amount, status, created_at) 
      VALUES (?, ?, ?, ?, ?, ?, 'active', NOW())
    `, [userId, wallet_address, validatorID, validator_name || `Validator-${userId}`, api_secret, stake_amount]);
    
    // Add activity record
    await connection.execute(`
      INSERT INTO user_activity 
      (user_id, type, description, amount, timestamp) 
      VALUES (?, 'validator_stake', 'Staked tokens for validator registration', ?, NOW())
    `, [userId, stake_amount]);
    
    await connection.commit();
    
    res.json({
      success: true,
      message: 'Successfully registered as validator',
      data: {
        validatorID,
        wallet_address,
        validator_name: validator_name || `Validator-${userId}`,
        stake_amount,
        status: 'active'
      }
    });
    
  } catch (error) {
    await connection.rollback();
    console.error('Validator registration error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error during validator registration'
    });
  } finally {
    connection.release();
  }
}

// Get validator status
export async function getValidatorStatus(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    
    const [validatorData] = await connection.execute(`
      SELECT v.*, ubw.wallet_name 
      FROM validators v
      JOIN user_blockchain_wallets ubw ON v.wallet_address = ubw.wallet_address
      WHERE v.user_id = ? AND v.status = 'active'
    `, [userId]);
    
    if (!Array.isArray(validatorData) || validatorData.length === 0) {
      return res.json({
        success: true,
        is_validator: false,
        message: 'User is not registered as a validator'
      });
    }
    
    const validator = validatorData[0];
    
    res.json({
      success: true,
      is_validator: true,
      validator: validator
    });
    
  } catch (error: any) {
    console.error('Get validator status error:', error);
    if (error.code === 'ER_NO_SUCH_TABLE') {
      console.warn('[VALIDATOR] Validators table does not exist - validator functionality disabled');
      return res.json({
        success: true,
        is_validator: false,
        message: 'Validator functionality not available'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to get validator status'
    });
  } finally {
    connection.release();
  }
}

// Stake additional tokens
export async function stakeTokens(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid stake amount'
      });
    }
    
    await connection.beginTransaction();
    
    // Check if user is registered validator
    const [validatorData] = await connection.execute(`
      SELECT validator_id, wallet_address, api_secret, stake_amount 
      FROM validators 
      WHERE user_id = ? AND status = 'active'
    `, [userId]);
    
    if (!(validatorData as any).length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'User must register as validator first'
      });
    }
    
    // Check user balance
    const [userBalance] = await connection.execute(`
      SELECT tokens FROM users WHERE id = ?
    `, [userId]);
    
    const currentBalance = (userBalance as any)[0]?.tokens || 0;
    if (currentBalance < amount) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient balance. Required: ${amount} ₱, Available: ${currentBalance} ₱`
      });
    }
    
    // Debit amount from user
    await connection.execute(`
      UPDATE users SET tokens = tokens - ? WHERE id = ?
    `, [amount, userId]);
    
    // Update validator stake amount
    await connection.execute(`
      UPDATE validators SET stake_amount = stake_amount + ? WHERE user_id = ?
    `, [amount, userId]);
    
    // Add activity record
    await connection.execute(`
      INSERT INTO user_activity 
      (user_id, type, description, amount, timestamp) 
      VALUES (?, 'validator_stake', 'Additional tokens staked', ?, NOW())
    `, [userId, amount]);
    
    await connection.commit();
    
    res.json({
      success: true,
      message: 'Tokens staked successfully',
      data: {
        amount,
        new_stake_total: (validatorData as any)[0].stake_amount + amount
      }
    });
    
  } catch (error) {
    await connection.rollback();
    console.error('Stake tokens error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  } finally {
    connection.release();
  }
}