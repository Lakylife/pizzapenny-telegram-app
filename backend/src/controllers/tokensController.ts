// controllers/tokensController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { UserClaim } from '../types/claim';

export async function sendTokens(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const fromUserId = req.user!.id;
    const { to_username, amount } = req.body;
    
    console.log(`[SEND TOKENS] User ${fromUserId} attempting to send ${amount} tokens to "${to_username}"`);
    
    if (!to_username || !amount || amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid parameters' 
      });
    }
    
    // Normalize username - remove @ symbol if present and trim whitespace
    const normalizedUsername = to_username.toString().trim().replace(/^@/, '');
    console.log(`[SEND TOKENS] Normalized username: "${normalizedUsername}"`);
    
    if (normalizedUsername.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid username' 
      });
    }
    
    await connection.beginTransaction();
    
    // Get sender details
    const senders = await connection.execute(
      'SELECT tokens, is_premium, username FROM users WHERE id = ?',
      [fromUserId]
    );
    
    if (((senders as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Sender not found' 
      });
    }
    
    const sender = (senders as any)[0][0];
    console.log(`[SEND TOKENS] Sender ${sender.username} has ${sender.tokens} tokens`);
    
    if (sender.tokens < amount) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient balance' 
      });
    }
    
    // Get receiver details - try both exact match and case-insensitive
    console.log(`[SEND TOKENS] Looking for user with username: "${normalizedUsername}"`);
    const receivers = await connection.execute(
      'SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)',
      [normalizedUsername]
    );
    
    console.log(`[SEND TOKENS] Found ${((receivers as any)[0]).length} matching users`);
    
    if (((receivers as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Recipient not found' 
      });
    }
    
    const toUserId = (receivers as any)[0][0].id;
    const receiverUsername = (receivers as any)[0][0].username;
    
    console.log(`[SEND TOKENS] Found recipient: ${receiverUsername} (ID: ${toUserId})`);
    
    if (fromUserId === toUserId) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot send tokens to yourself' 
      });
    }
    
    // Calculate transaction fee
    const fee = sender.is_premium ? 0 : Math.ceil(amount * 0.01); // 1% fee for non-premium
    const amountAfterFee = amount - fee;
    
    console.log(`[SEND TOKENS] Transfer details: amount=${amount}, fee=${fee}, amountAfterFee=${amountAfterFee}`);
    
    // Execute transfer
    console.log(`[SEND TOKENS] Updating sender balance...`);
    await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ?',
      [amount, fromUserId]
    );
    
    console.log(`[SEND TOKENS] Updating receiver balance...`);
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [amountAfterFee, toUserId]
    );
    
    // Check if token_transactions table exists and has the right structure
    console.log(`[SEND TOKENS] Recording transaction...`);
    try {
      // First try with the 'notes' column
      const result = await connection.execute(
        `INSERT INTO token_transactions 
         (from_user_id, to_user_id, amount, fee, status, notes) 
         VALUES (?, ?, ?, ?, 'completed', ?)`,
        [fromUserId, toUserId, amount, fee, `Transfer from @${sender.username} to @${receiverUsername}`]
      );
      console.log(`[SEND TOKENS] Transaction recorded with notes`);
    } catch (error: any) {
      console.log(`[SEND TOKENS] Error with notes column, trying without:`, error.message);
      // If 'notes' column doesn't exist, try without it
      if (error.code === 'ER_BAD_FIELD_ERROR' && error.message.includes('notes')) {
        const result = await connection.execute(
          `INSERT INTO token_transactions 
           (from_user_id, to_user_id, amount, fee, status, description) 
           VALUES (?, ?, ?, ?, 'completed', ?)`,
          [fromUserId, toUserId, amount, fee, `Transfer from @${sender.username} to @${receiverUsername}`]
        );
        console.log(`[SEND TOKENS] Transaction recorded with description`);
      } else if (error.code === 'ER_BAD_FIELD_ERROR' && error.message.includes('description')) {
        // Try with minimal columns
        const result = await connection.execute(
          `INSERT INTO token_transactions 
           (from_user_id, to_user_id, amount, fee, status) 
           VALUES (?, ?, ?, ?, 'completed')`,
          [fromUserId, toUserId, amount, fee]
        );
        console.log(`[SEND TOKENS] Transaction recorded with minimal columns`);
      } else {
        throw error; // Re-throw if it's a different error
      }
    }
    
    // Get the transaction ID for response - we need to declare result outside try-catch
    let transactionId = null;
    try {
      const lastInsert = await connection.execute('SELECT LAST_INSERT_ID() as id');
      transactionId = ((lastInsert as any)[0][0]).id;
    } catch (error) {
      console.log(`[SEND TOKENS] Could not get transaction ID:`, error);
      transactionId = Date.now(); // Fallback ID
    }
    
    // Create notifications
    console.log(`[SEND TOKENS] Creating notifications...`);
    console.log(`[SEND TOKENS] From user ID: ${fromUserId}, To user ID: ${toUserId}`);
    console.log(`[SEND TOKENS] Sender username: ${sender.username}, Receiver username: ${receiverUsername}`);
    
    try {
      console.log(`[SEND TOKENS] Creating sender notification...`);
      const senderNotificationId = await createNotification(
        fromUserId, 
        `Sent ${amount} tokens to @${receiverUsername}`,
        'success'
      );
      console.log(`[SEND TOKENS] Sender notification created with ID: ${senderNotificationId}`);
      
      console.log(`[SEND TOKENS] Creating receiver notification...`);
      const receiverNotificationId = await createNotification(
        toUserId, 
        `Received ${amountAfterFee} tokens from @${sender.username}`,
        'success'
      );
      console.log(`[SEND TOKENS] Receiver notification created with ID: ${receiverNotificationId}`);
      
      console.log(`[SEND TOKENS] Both notifications created successfully - Sender: ${senderNotificationId}, Receiver: ${receiverNotificationId}`);
    } catch (error) {
      console.error(`[SEND TOKENS] Error creating notifications:`, error);
      console.error(`[SEND TOKENS] Error details:`, {
        message: error.message,
        stack: error.stack,
        fromUserId,
        toUserId,
        senderUsername: sender.username,
        receiverUsername
      });
      // Continue anyway - notifications are not critical
    }
    
    console.log(`[SEND TOKENS] Committing transaction...`);
    await connection.commit();
    console.log(`[SEND TOKENS] Transaction completed successfully`);
    
    res.json({
      success: true,
      data: {
        transaction_id: transactionId,
        amount_sent: amount,
        fee: fee,
        amount_received: amountAfterFee,
        sender: sender.username,
        recipient: receiverUsername,
        timestamp: new Date().toISOString(),
        is_premium: sender.is_premium
      }
    });
  } catch (error: any) {
    await connection.rollback();
    console.error('[SEND TOKENS ERROR] Full error details:', {
      message: error.message,
      code: error.code,
      errno: error.errno,
      stack: error.stack
    });
    
    // Provide more specific error messages
    let errorMessage = 'Internal server error';
    if (error.code === 'ER_BAD_FIELD_ERROR') {
      errorMessage = 'Database schema error - please contact support';
    } else if (error.code === 'ER_NO_SUCH_TABLE') {
      errorMessage = 'Database table missing - please contact support';
    } else if (error.message.includes('Insufficient balance')) {
      errorMessage = 'Insufficient balance';
    }
    
    res.status(500).json({ 
      success: false, 
      message: errorMessage,
      debug: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    connection.release();
  }
}

export async function getTokenStats(req: AuthRequest, res: Response) {
  try {
    const stats = await executeQuery(
      'SELECT * FROM token_statistics LIMIT 1'
    );
    
    if ((stats as any).length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Token statistics not found' 
      });
    }
    
    // Calculate additional statistics
    const circulatingSupply = (stats as any)[0].presale_sold + stats[0].free_distributed;
    const marketCap = circulatingSupply * 0.00015; // Current price estimation
    
    res.json({
      success: true,
      data: {
        ...stats[0],
        circulating_supply: circulatingSupply,
        market_cap: marketCap,
        price_usd: 0.00015 // Current price
      }
    });
  } catch (error) {
    console.error('Error getting token stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getPresale(req: AuthRequest, res: Response) {
  try {
    // Get active round data
    const activeRound = await executeQuery(
      `SELECT * FROM presale_rounds 
       WHERE status = 'active' 
       LIMIT 1`
    );
    
    // Get presale statistics
    const stats = await executeQuery(
      `SELECT 
        COALESCE(SUM(allocated), 0) as totalAllocated,
        COALESCE(SUM(sold), 0) as totalSold,
        COALESCE(SUM(raised_ton), 0) as totalRaised,
        COUNT(DISTINCT round_number) as totalRounds
       FROM presale_rounds`
    );
    
    // Get user's participation
    let userParticipation = null;
    if (req.user?.id) {
      userParticipation = await executeQuery(
        `SELECT 
          COALESCE(SUM(tokens_amount), 0) as totalTokensPurchased,
          COALESCE(SUM(amount_ton), 0) as totalTonSpent,
          COUNT(*) as transactionCount
         FROM presale_purchases
         WHERE user_id = ? AND status = 'completed'`,
        [req.user.id]
      );
    }
    
    const currentRound = activeRound[0] || null;
    let progress = 0;
    let daysLeft = 0;
    
    if (currentRound) {
      progress = Math.round((currentRound.sold / currentRound.allocated) * 100);
      const endDate = new Date(currentRound.end_date || Date.now() + 30 * 24 * 60 * 60 * 1000);
      const now = new Date();
      daysLeft = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
    }
    
    res.json({
      currentRound: currentRound ? {
        number: currentRound.round_number,
        progress: progress,
        tokensRemaining: currentRound.allocated - currentRound.sold,
        price: currentRound.price,
        endDate: currentRound.end_date,
        daysLeft: daysLeft
      } : null,
      stats: {
        totalRaised: stats[0].totalRaised || 0,
        totalSold: stats[0].totalSold || 0,
        participants: 1234 // Mock for now, can be calculated from transactions
      },
      userParticipation: userParticipation ? {
        tokensOwned: userParticipation[0].totalTokensPurchased,
        tonSpent: userParticipation[0].totalTonSpent,
        transactions: userParticipation[0].transactionCount
      } : null
    });
  } catch (error) {
    console.error('Error getting presale data:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getPresaleRounds(req: AuthRequest, res: Response) {
  try {
    const rounds = await executeQuery(
      `SELECT * FROM presale_rounds 
       ORDER BY round_number`
    );
    
    // Calculate additional data for each round
    const roundsWithStats = rounds.map(round => ({
      ...round,
      sold_percentage: (round.sold / round.allocated * 100).toFixed(2),
      tokens_remaining: round.allocated - round.sold,
      is_active: round.status === 'active',
      days_remaining: round.end_date ? 
        Math.max(0, Math.ceil((new Date(round.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 
        null
    }));
    
    res.json({
      success: true,
      data: roundsWithStats
    });
  } catch (error) {
    console.error('Error getting presale rounds:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function participateInPresale(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { ton_amount, wallet_address } = req.body;
    
    if (!ton_amount || !wallet_address || ton_amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid parameters' 
      });
    }
    
    await connection.beginTransaction();
    
    // Get active round
    const rounds = await connection.execute(
      `SELECT * FROM presale_rounds 
       WHERE status = 'active' 
       ORDER BY round_number DESC 
       LIMIT 1`
    );
    
    if (((rounds as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'No active presale round' 
      });
    }
    
    const round = (rounds as any)[0][0];
    
    // Check minimum and maximum amounts
    if (ton_amount < 0.1) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Minimum purchase is 0.1 TON' 
      });
    }
    
    if (ton_amount > 1000) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Maximum purchase is 1000 TON' 
      });
    }
    
    // Calculate tokens to receive
    const tokensToReceive = Math.floor(ton_amount / round.price);
    
    // Check if enough tokens available
    const tokensRemaining = round.allocated - round.sold;
    if (tokensToReceive > tokensRemaining) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Not enough tokens available in this round' 
      });
    }
    
    // Generate payment address and memo
    const paymentAddress = process.env.TON_PRESALE_ADDRESS || 'EQBvW8Z3vF1Dp7BjU1nJZRZLDZDHJbdx6dBi2wmho3PH5n5K';
    const paymentMemo = `PRESALE_${userId}_${Date.now()}`;
    
    // Create pending transaction
    const result = await connection.execute(
      `INSERT INTO presale_purchases 
       (user_id, round_id, amount_ton, tokens_purchased, wallet_address, payment_memo, status) 
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
      [userId, round.id, ton_amount, tokensToReceive, wallet_address, paymentMemo]
    );
    
    // Update presale round
    await connection.execute(
      `UPDATE presale_rounds 
       SET sold = sold + ?, 
           raised_ton = raised_ton + ?,
           participants = participants + 1
       WHERE id = ?`,
      [tokensToReceive, ton_amount, round.id]
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        transaction_id: (result[0] as any).insertId,
        payment_address: paymentAddress,
        payment_memo: paymentMemo,
        amount_ton: ton_amount,
        tokens_to_receive: tokensToReceive,
        expire_at: new Date(Date.now() + 30 * 60 * 1000) // 30 minutes
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error participating in presale:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function checkPresaleTransaction(req: AuthRequest, res: Response) {
  try {
    const { transaction_id } = req.params;
    const userId = req.user!.id;
    
    const transaction = await executeQuery(
      `SELECT * FROM presale_purchases 
       WHERE id = ? AND user_id = ?`,
      [transaction_id, userId]
    );
    
    if ((transaction as any).length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Transaction not found' 
      });
    }
    
    const txn = transaction[0];
    
    // In production, you would check the blockchain here
    // For now, we'll simulate verification after 5 seconds
    if (txn.status === 'pending') {
      // Simulate transaction verification after 5 seconds
      setTimeout(async () => {
        await processPresaleTransaction(txn.id);
      }, 5000);
    }
    
    res.json({
      success: true,
      data: {
        status: txn.status,
        amount_ton: txn.amount_ton,
        tokens_amount: txn.tokens_purchased,
        created_at: txn.created_at,
        completed_at: txn.completed_at
      }
    });
  } catch (error) {
    console.error('Error checking presale transaction:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function processPresaleTransaction(transactionId: number) {
  const connection = await getConnection();
  
  try {
    await connection.beginTransaction();
    
    // Get transaction details
    const txns = await connection.execute(
      `SELECT * FROM presale_purchases 
       WHERE id = ? AND status = 'pending'`,
      [transactionId]
    );
    
    if (((txns as any)[0]).length === 0) {
      await connection.rollback();
      return;
    }
    
    const txn = (txns as any)[0][0];
    
    // Update presale round
    await connection.execute(
      `UPDATE presale_rounds 
       SET sold = sold + ?, 
           raised_ton = raised_ton + ? 
       WHERE id = ?`,
      [txn.tokens_purchased, txn.amount_ton, txn.round_id]
    );
    
    // Add tokens to user
    await connection.execute(
      'UPDATE users SET presale_tokens = presale_tokens + ? WHERE id = ?',
      [txn.tokens_purchased, txn.user_id]
    );
    
    // Update transaction status
    await connection.execute(
      `UPDATE presale_purchases 
       SET status = 'completed', 
           completed_at = NOW() 
       WHERE id = ?`,
      [transactionId]
    );
    
    // Create notification
    await connection.execute(
      `INSERT INTO notifications (user_id, message, type, title) 
       VALUES (?, ?, 'success', '')`,
      [txn.user_id, `Presale purchase completed! Received ${txn.tokens_purchased} PZPNY tokens`]
    );
    
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    console.error('Error processing presale transaction:', error);
  } finally {
    connection.release();
  }
}

// Token Distribution System
export async function getDistributionCampaigns(req: AuthRequest, res: Response) {
  try {
    interface Campaign {
      id: number;
      name: string;
      type: string;
      total_tokens: number;
      tokens_distributed: number;
      status: 'active' | 'scheduled';
      start_date: Date;
      end_date: Date;
      criteria: string;
    }

    const campaigns = await executeQuery<Campaign[]>(
      `SELECT * FROM distribution_campaigns 
       WHERE status IN ('active', 'scheduled') 
       ORDER BY start_date DESC`
    );

    const userClaims = await executeQuery<UserClaim[]>(
      `SELECT campaign_id, claimed_amount, claim_date 
       FROM user_claims 
       WHERE user_id = ?`,
      [req.user!.id]
    );

    const userClaimsMap = new Map<number, UserClaim>(
      userClaims.map((claim) => [claim.campaign_id, claim])
    );

    const campaignsWithUserStatus = campaigns.map((campaign) => ({
      ...campaign,
      user_claimed: userClaimsMap.has(campaign.id),
      user_claim_amount: userClaimsMap.get(campaign.id)?.claimed_amount || 0,
      tokens_remaining: campaign.total_tokens - campaign.tokens_distributed,
    }));

    res.json({
      success: true,
      data: campaignsWithUserStatus,
    });
  } catch (error) {
    console.error('Error getting distribution campaigns:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function createDistributionCampaign(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const { name, type, total_tokens, criteria, start_date, end_date } = req.body;
    
    if (!name || !type || !total_tokens || !criteria) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required parameters' 
      });
    }
    
    await connection.beginTransaction();
    
    // Create the campaign
    const result = await connection.execute(
      `INSERT INTO distribution_campaigns 
       (name, type, total_tokens, tokens_distributed, criteria, start_date, end_date, status) 
       VALUES (?, ?, ?, 0, ?, ?, ?, 'scheduled')`,
      [name, type, total_tokens, JSON.stringify(criteria), start_date, end_date]
    );
    
    const campaignId = (result[0] as any).insertId;
    
    // If it's an airdrop, calculate eligible users and create claim records
    if (type === 'airdrop') {
      const eligibleUsers = await getEligibleUsersForCampaign(criteria, connection);
      const tokenPerUser = Math.floor(total_tokens / eligibleUsers.length);
      
      for (const user of eligibleUsers) {
        await connection.execute(
          `INSERT INTO airdrop_allocations 
           (campaign_id, user_id, amount, claimed, created_at) 
           VALUES (?, ?, ?, 0, NOW())`,
          [campaignId, user.id, tokenPerUser]
        );
      }
    }
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        campaign_id: campaignId,
        message: 'Distribution campaign created successfully'
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error creating distribution campaign:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function claimDistributionTokens(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { campaign_id } = req.params;
    
    await connection.beginTransaction();
    
    // Check if campaign exists and is active
    const campaigns = await connection.execute(
      `SELECT * FROM distribution_campaigns 
       WHERE id = ? AND status = 'active'`,
      [campaign_id]
    );
    
    if (((campaigns as any)[0]).length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found or not active' 
      });
    }
    
    const campaign = (campaigns as any)[0][0];
    
    // Check if user already claimed
    const existingClaims = await connection.execute(
      `SELECT * FROM user_claims 
       WHERE campaign_id = ? AND user_id = ?`,
      [campaign_id, userId]
    );
    
    if (((existingClaims as any)[0]).length > 0) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Already claimed from this campaign' 
      });
    }
    
    // Check eligibility and calculate amount
    let claimAmount = 0;
    
    if (campaign.type === 'airdrop') {
      const allocations = await connection.execute(
        `SELECT * FROM airdrop_allocations 
         WHERE campaign_id = ? AND user_id = ? AND claimed = 0`,
        [campaign_id, userId]
      );
      
      if (((allocations as any)[0]).length === 0) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'Not eligible for this airdrop' 
        });
      }
      
      claimAmount = (allocations as any)[0][0].amount;
      
      // Update allocation as claimed
      await connection.execute(
        `UPDATE airdrop_allocations 
         SET claimed = 1, claimed_at = NOW() 
         WHERE campaign_id = ? AND user_id = ?`,
        [campaign_id, userId]
      );
    } else if (campaign.type === 'reward_pool') {
      // Calculate reward based on user activity
      const userActivity = await getUserActivityScore(userId, campaign.criteria, connection);
      claimAmount = calculateRewardAmount(userActivity, campaign.total_tokens);
    }
    
    if (claimAmount <= 0) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'No tokens to claim' 
      });
    }
    
    // Update user balance
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [claimAmount, userId]
    );
    
    // Record the claim
    await connection.execute(
      `INSERT INTO user_claims 
       (user_id, campaign_id, claimed_amount, claim_date) 
       VALUES (?, ?, ?, NOW())`,
      [userId, campaign_id, claimAmount]
    );
    
    // Update campaign stats
    await connection.execute(
      `UPDATE distribution_campaigns 
       SET tokens_distributed = tokens_distributed + ? 
       WHERE id = ?`,
      [claimAmount, campaign_id]
    );
    
    // Create notification
    await createNotification(
      userId,
      `Claimed ${claimAmount} tokens from ${campaign.name}`,
      'success'
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        claimed_amount: claimAmount,
        message: 'Tokens claimed successfully'
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error claiming distribution tokens:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

// Helper functions
async function getEligibleUsersForCampaign(criteria: any, connection: any) {
  let query = 'SELECT id FROM users WHERE 1=1';
  const params = [];
  
  if (criteria.min_level) {
    query += ' AND level >= ?';
    params.push(criteria.min_level);
  }
  
  if (criteria.min_tokens) {
    query += ' AND tokens >= ?';
    params.push(criteria.min_tokens);
  }
  
  if (criteria.must_be_premium) {
    query += ' AND is_premium = 1';
  }
  
  if (criteria.joined_before) {
    query += ' AND created_at <= ?';
    params.push(criteria.joined_before);
  }
  
  const result = await connection.execute(query, params);
  return result[0];
}

async function getUserActivityScore(userId: number, criteria: any, connection: any) {
  let score = 0;
  
  // Get user stats
  const stats = await connection.execute(
    'SELECT * FROM user_stats WHERE user_id = ?',
    [userId]
  );
  
  if (stats[0].length === 0) return 0;
  
  const userStats = stats[0][0];
  
  // Calculate score based on criteria
  if (criteria.farming_hours_weight) {
    score += userStats.farming_hours * criteria.farming_hours_weight;
  }
  
  if (criteria.tasks_completed_weight) {
    score += userStats.tasks_completed * criteria.tasks_completed_weight;
  }
  
  if (criteria.referrals_weight) {
    score += userStats.total_referrals * criteria.referrals_weight;
  }
  
  return score;
}

function calculateRewardAmount(activityScore: number, totalTokens: number) {
  // Simple linear distribution based on activity score
  // In production, this would be more sophisticated
  const baseReward = 100;
  const scoreMultiplier = 0.1;
  return Math.floor(baseReward + (activityScore * scoreMultiplier));
}