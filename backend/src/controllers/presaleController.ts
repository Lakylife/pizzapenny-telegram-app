// controllers/presaleController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { presaleRewardService } from '../services/presaleRewardService';
import { blockchainVerificationService } from '../services/verifyBlockchainTransactions';
import { logger } from '../utils/logger';

export async function getPresaleStats(req: any, res: Response) {
  try {
    const userId = req.user?.id || null;
    
    // Get current date for round status calculation
    const currentDate = new Date().toISOString().slice(0, 10);
    
    // Define presale rounds data
    const roundsData = [
      {
        round: 1,
        price: 0.00005,
        allocation: 90000000,
        sold: 89500000,
        start_date: "2025-04-01T00:00:00.000Z",
        end_date: "2025-05-15T00:00:00.000Z",
        status: "completed"
      },
      {
        round: 2,
        price: 0.00008,
        allocation: 90000000,
        sold: 22500000,
        start_date: "2025-05-20T00:00:00.000Z",
        end_date: "2025-08-01T00:00:00.000Z",
        status: "active"
      },
      {
        round: 3,
        price: 0.00012,
        allocation: 90000000,
        sold: 0,
        start_date: "2025-08-15T00:00:00.000Z",
        end_date: "2025-10-15T00:00:00.000Z",
        status: "upcoming"
      },
      {
        round: 4,
        price: 0.00015,
        allocation: 90000000,
        sold: 0,
        start_date: "2025-11-01T00:00:00.000Z",
        end_date: "2025-12-15T00:00:00.000Z",
        status: "upcoming"
      }
    ];
    
    // Get the current active round
    const currentRound = roundsData.find(r => r.status === 'active')?.round || 1;
    const activeRound = roundsData.find(r => r.round === currentRound);
    
    let query = `SELECT 
        COALESCE(SUM(amount_ton), 0) as total_raised,
        COALESCE(SUM(tokens_purchased), 0) as total_sold,
        COUNT(DISTINCT user_id) as participants,
        DATE_ADD(CURDATE(), INTERVAL 30 DAY) as end_date,
        ? as price_per_token,
        10 as min_purchase,
        15000 as max_purchase,
        ? as your_allocation,
        ? as current_round`;
    
    let params = [
      activeRound?.price || 0.00008,
      userId ? 50000 : 0, // Default allocation per user
      currentRound
    ];
    
    query += `
      FROM presale_purchases
      WHERE status = 'completed'`;
    
    const stats = await executeQuery(query, params);
    
    // Add rounds data to response
    const response = {
      ...stats[0],
      rounds_data: roundsData
    };

    res.json({ 
      success: true,
      data: response 
    });
  } catch (error) {
    console.error('Error getting presale stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function createPresaleTransaction(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const { amount, ton_amount, round } = req.body;
    const userId = req.user!.id;
    
    // Validate round is active
    const roundsData = [
      {
        round: 1,
        price: 0.00005,
        allocation: 90000000,
        sold: 89500000,
        start_date: "2025-04-01T00:00:00.000Z",
        end_date: "2025-05-15T00:00:00.000Z",
        status: "completed"
      },
      {
        round: 2,
        price: 0.00008,
        allocation: 90000000,
        sold: 22500000,
        start_date: "2025-05-20T00:00:00.000Z",
        end_date: "2025-08-01T00:00:00.000Z",
        status: "active"
      },
      {
        round: 3,
        price: 0.00012,
        allocation: 90000000,
        sold: 0,
        start_date: "2025-08-15T00:00:00.000Z",
        end_date: "2025-10-15T00:00:00.000Z",
        status: "upcoming"
      },
      {
        round: 4,
        price: 0.00015,
        allocation: 90000000,
        sold: 0,
        start_date: "2025-11-01T00:00:00.000Z",
        end_date: "2025-12-15T00:00:00.000Z",
        status: "upcoming"
      }
    ];
    
    const selectedRound = roundsData.find(r => r.round === round);
    
    if (!selectedRound || selectedRound.status !== 'active') {
      return res.status(400).json({ 
        success: false, 
        message: 'Selected round is not active' 
      });
    }
    
    // Validate purchase amount
    if (ton_amount < 10) {
      return res.status(400).json({ 
        success: false, 
        message: 'Minimum purchase amount is 10 TON' 
      });
    }
    
    if (ton_amount > 15000) {
      return res.status(400).json({ 
        success: false, 
        message: 'Maximum purchase amount is 15000 TON' 
      });
    }

    // Create transaction record
    await connection.beginTransaction();
    
    const result = await connection.execute(
      `INSERT INTO presale_purchases 
       (user_id, tokens_purchased, amount_ton, payment_address, status, presale_round) 
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [
        userId, 
        amount, 
        ton_amount, 
        process.env.PRESALE_WALLET_ADDRESS || 'UQCNM7rHN0pXMJJvQo8t6KkKgfVcNVVQN_qJXIyxJnHWb4Po',
        round
      ]
    );
    
    const transactionId = (result as any)[0].insertId;
    
    // Generate payload
    const payload = Buffer.from(`presale:${transactionId}:${userId}:${round}`).toString('base64');
    
    await connection.commit();
    
    res.json({
      success: true,
      payment_address: process.env.PRESALE_WALLET_ADDRESS || 'UQCNM7rHN0pXMJJvQo8t6KkKgfVcNVVQN_qJXIyxJnHWb4Po',
      amount: ton_amount,
      payload,
      transaction_id: transactionId
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error creating presale transaction:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function verifyPresalePayment(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const { transaction_hash, transaction_id } = req.body;
    const userId = req.user!.id;

    // Verify this transaction_id belongs to this user
    const purchaseCheck = await executeQuery(
      'SELECT id, tokens_purchased, amount_ton, presale_round, status FROM presale_purchases WHERE id = ? AND user_id = ?',
      [transaction_id, userId]
    );
    
    if (purchaseCheck.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }
    
    const purchase = purchaseCheck[0] as any;
    
    // If already completed, just return success
    if (purchase.status === 'completed') {
      return res.json({ success: true, message: 'Payment already verified' });
    }
    
    // Create payload for verification - same format as used when creating transaction
    const payload = Buffer.from(`presale:${purchase.id}:${userId}:${purchase.presale_round}`).toString('base64');
    
    // Verify on blockchain
    const isVerified = await blockchainVerificationService.verifyPresaleTransaction(
      transaction_hash,
      parseFloat(purchase.amount_ton),
      payload
    );
    
    if (!isVerified) {
      return res.status(400).json({ 
        success: false, 
        message: 'Transaction verification failed. Please make sure you sent the exact amount to the correct address with the correct payload.'
      });
    }
    
    // Proceed with verification
    await connection.beginTransaction();
    
    try {
      // Update transaction status
      await connection.execute(
        `UPDATE presale_purchases 
         SET status = 'completed', transaction_hash = ?, completed_at = NOW() 
         WHERE id = ? AND user_id = ?`,
        [transaction_hash, transaction_id, userId]
      );
      
      // Update user presale balance
      await connection.execute(
        `UPDATE users 
         SET presale_tokens = presale_tokens + ?, updated_at = NOW() 
         WHERE id = ?`,
        [purchase.tokens_purchased, userId]
      );
      
      // Save user's wallet address if not already saved
      const [sender] = await executeQuery(
        'SELECT ton_wallet_address FROM users WHERE id = ?', 
        [userId]
      );
      
      if (!sender[0]?.ton_wallet_address) {
        // Extract sender address from transaction
        // This would need actual blockchain query in production
        // For now just log that we would save it
        logger.info(`Would save wallet address for user ${userId} from transaction ${transaction_hash}`);
      }
      
      // Process presale rewards (bonus tokens, achievements, referrer rewards)
      await presaleRewardService.processPresaleReward(
        userId,
        parseFloat(purchase.amount_ton),
        parseInt(purchase.tokens_purchased),
        transaction_hash,
        parseInt(purchase.presale_round || 1)
      );
      
      await connection.commit();
      
      // Update stats
      setTimeout(() => {
        executeQuery('UPDATE presale_rounds SET sold = sold + ? WHERE round = ?', 
          [purchase.tokens_purchased, purchase.presale_round])
          .catch(err => logger.error('Error updating presale stats:', err));
      }, 100);
      
      res.json({
        success: true,
        message: 'Payment verified successfully',
        presale_tokens: purchase.tokens_purchased
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    await connection.rollback();
    logger.error('Error verifying presale payment:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}