// controllers/walletController.ts
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { logger } from '../utils/logger';
import axios from 'axios';

interface ConnectWalletRequest {
  wallet_address: string;
}

export async function connectWallet(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const connection = await getConnection();
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      const userId = req.user.id;
      const { wallet_address } = req.body as ConnectWalletRequest;

      if (!wallet_address || typeof wallet_address !== 'string') {
        connection.release();
        res.status(400).json({ success: false, message: 'Invalid wallet address' });
        return;
      }

      await connection.beginTransaction();

      // Check if user already has a wallet connected
      const [existingWallets] = await connection.execute(
        'SELECT id, has_received_reward FROM user_wallets WHERE user_id = ?',
        [userId]
      );

      if (Array.isArray(existingWallets) && existingWallets.length > 0) {
        const wallet = existingWallets[0] as { id: number, has_received_reward: number };
        
        try {
          // Update the wallet address
          await connection.execute(
            'UPDATE user_wallets SET wallet_address = ?, updated_at = NOW() WHERE id = ?',
            [wallet_address, wallet.id]
          );

          const hasReceivedReward = wallet.has_received_reward === 1;

          if (!hasReceivedReward) {
            const rewardAmount = 1000;
            
            await connection.execute(
              'UPDATE users SET tokens = tokens + ? WHERE id = ?',
              [rewardAmount, userId]
            );

            await connection.execute(
              'UPDATE user_wallets SET has_received_reward = 1 WHERE id = ?',
              [wallet.id]
            );

            await connection.execute(
              'INSERT INTO user_activity (user_id, type, description, amount, timestamp) VALUES (?, ?, ?, ?, NOW())',
              [userId, 'reward', 'TON Wallet connection reward', rewardAmount]
            );

            await connection.commit();
            
            // This is outside the critical transaction path, so if it fails, we still proceed
            try {
              await createNotification(userId, `Received ${rewardAmount} tokens for connecting TON Wallet!`, 'success');
            } catch (notificationError) {
              logger.warn(`Could not create notification for wallet reward for user ${userId}, but the wallet was connected:`, notificationError);
            }

            connection.release();
            res.status(200).json({
              success: true,
              message: 'Wallet connected and one-time reward received',
              data: {
                wallet_address,
                reward_amount: rewardAmount,
                has_received_reward: true
              }
            });
            return;
          }

          await connection.commit();
          
          connection.release();
          res.status(200).json({
            success: true,
            message: 'Wallet already connected and reward already received',
            data: {
              wallet_address,
              has_received_reward: hasReceivedReward,
              reward_amount: 0
            }
          });
          return;
        } catch (dbError: any) {
          await connection.rollback();
          
          // Retry on lock timeout or deadlock
          if ((dbError.code === 'ER_LOCK_WAIT_TIMEOUT' || dbError.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
            attempt++;
            logger.warn(`Database lock error when connecting wallet for user ${userId}, retrying (${attempt}/${maxRetries})...`);
            // Exponential backoff: 200ms, 400ms, 800ms, etc.
            await new Promise(resolve => setTimeout(resolve, 200 * Math.pow(2, attempt - 1)));
            continue;
          }
          
          throw dbError; // Re-throw for non-retryable errors
        }
      }

      // No existing wallet found, create a new one
      const rewardAmount = 1000;
      
      try {
        // Critical section that may cause lock timeouts
        await connection.execute(
          'INSERT INTO user_wallets (user_id, wallet_address, has_received_reward, created_at, updated_at) VALUES (?, ?, 1, NOW(), NOW())',
          [userId, wallet_address]
        );
        
        await connection.execute(
          'UPDATE users SET tokens = tokens + ? WHERE id = ?',
          [rewardAmount, userId]
        );
        
        await connection.execute(
          'INSERT INTO user_activity (user_id, type, description, amount, timestamp) VALUES (?, ?, ?, ?, NOW())',
          [userId, 'reward', 'TON Wallet connection reward', rewardAmount]
        );
        
        await connection.commit();
        
        // This is outside the critical transaction path, so if it fails, we still proceed
        try {
          await createNotification(userId, `Received ${rewardAmount} tokens for connecting TON Wallet!`, 'success');
        } catch (notificationError) {
          logger.warn(`Could not create notification for wallet reward for user ${userId}, but the wallet was connected:`, notificationError);
        }

        connection.release();
        res.status(200).json({
          success: true,
          message: 'Wallet connected and one-time reward received',
          data: {
            wallet_address,
            reward_amount: rewardAmount,
            has_received_reward: true
          }
        });
        return;
      } catch (dbError: any) {
        await connection.rollback();
        
        // Retry on lock timeout or deadlock
        if ((dbError.code === 'ER_LOCK_WAIT_TIMEOUT' || dbError.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
          attempt++;
          logger.warn(`Database lock error when connecting wallet for user ${userId}, retrying (${attempt}/${maxRetries})...`);
          // Exponential backoff: 200ms, 400ms, 800ms, etc.
          await new Promise(resolve => setTimeout(resolve, 200 * Math.pow(2, attempt - 1)));
          continue;
        }
        
        throw dbError; // Re-throw for non-retryable errors
      }
    } catch (error) {
      // Final error handling after all retries or for non-retryable errors
      try {
        await connection.rollback();
      } catch (rollbackError) {
        logger.error('Error rolling back transaction:', rollbackError);
      }
      
      logger.error('Error connecting wallet:', error);
      connection.release();
      res.status(500).json({ success: false, message: 'An error occurred while connecting wallet' });
      return;
    }
  }
  
  // If we reach here, all retries failed
  connection.release();
  res.status(503).json({ 
    success: false, 
    message: 'Service temporarily unavailable. Please try again later.' 
  });
}

export async function getWalletStatus(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      const userId = req.user.id;

      const wallets = await executeQuery(
        'SELECT wallet_address, has_received_reward FROM user_wallets WHERE user_id = ?',
        [userId]
      );

      if (Array.isArray(wallets) && wallets.length > 0) {
        const wallet = wallets[0] as { wallet_address: string, has_received_reward: number };
        
        res.status(200).json({
          success: true,
          data: {
            has_wallet: true,
            wallet_address: wallet.wallet_address,
            has_received_reward: wallet.has_received_reward === 1
          }
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          has_wallet: false,
          has_received_reward: false
        }
      });
      return;
    } catch (error: any) {
      // Check if this is a lock timeout error - if so, retry with exponential backoff
      if ((error.code === 'ER_LOCK_WAIT_TIMEOUT' || error.code === 'ER_LOCK_DEADLOCK') && attempt < maxRetries - 1) {
        attempt++;
        logger.warn(`Database lock error when getting wallet status for user ${req.user.id}, retrying (${attempt}/${maxRetries})...`);
        // Exponential backoff: 200ms, 400ms, 800ms, etc.
        await new Promise(resolve => setTimeout(resolve, 200 * Math.pow(2, attempt - 1)));
        continue;
      }
      
      // For other errors or if we've exhausted retries, return an error response
      logger.error('Error getting wallet status:', error);
      res.status(500).json({ success: false, message: 'An error occurred while getting wallet status' });
      return;
    }
  }
  
  // If we reach here, all retries failed
  res.status(503).json({ 
    success: false, 
    message: 'Service temporarily unavailable. Please try again later.' 
  });
}

export async function createBlockchainWallet(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const connection = await getConnection();
  
  try {
    const { passphrase, walletName } = req.body;
    const userId = req.user.id;
    
    // Check if user already has wallets (for seamless creation)
    const [userWallets] = await connection.execute(
      'SELECT api_secret FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE AND api_secret IS NOT NULL LIMIT 1',
      [userId]
    );
    
    let actualPassphrase = passphrase;
    const hasExistingWallets = Array.isArray(userWallets) && userWallets.length > 0;
    
    // If user has existing wallets and no passphrase provided, use existing session
    if (hasExistingWallets && !passphrase) {
      // For seamless creation, we'll use a derived passphrase from existing wallet
      const existingWallet = userWallets[0] as any;
      actualPassphrase = existingWallet.api_secret; // Use API secret as passphrase for consistency
    } else if (!passphrase) {
      // First wallet creation - use default passphrase without special characters
      actualPassphrase = 'Phasepassword';
    }

    // Make request to blockchain API server with retry logic
    let response;
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        response = await axios.post(`${process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524'}/api/wallet/create`, {
          passphrase: actualPassphrase
        }, {
          timeout: 15000, // Increased timeout
          headers: {
            'Content-Type': 'application/json'
          }
        });
        break; // Success, exit retry loop
      } catch (error: any) {
        attempts++;
        
        if (error.response?.status === 429) {
          const retryAfter = error.response.data?.retryAfter || 30;
          logger.warn(`Rate limited, attempt ${attempts}/${maxAttempts}, retrying after ${retryAfter}s`);
          
          if (attempts < maxAttempts) {
            // Wait before retry (reduced time for better UX)
            await new Promise(resolve => setTimeout(resolve, Math.min(retryAfter * 1000, 10000)));
          } else {
            connection.release();
            res.status(429).json({ 
              error: 'Blockchain service is temporarily busy. Please try again in a few minutes.',
              retryAfter: Math.ceil(retryAfter / 60) // Convert to minutes
            });
            return;
          }
        } else {
          // Other error, don't retry
          throw error;
        }
      }
    }

    const walletData = response.data;

    await connection.beginTransaction();

    // Check how many wallets user already has
    const [existingWallets] = await connection.execute(
      'SELECT COUNT(*) as count FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );

    const walletCount = (existingWallets as any)[0].count;
    const defaultName = walletName || `Wallet ${walletCount + 1}`;
    const isFirst = walletCount === 0;

    // Save wallet to database with all details
    await connection.execute(
      `INSERT INTO user_blockchain_wallets 
       (user_id, wallet_name, wallet_address, wallet_order, is_primary, public_key, api_secret, miner_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, defaultName, walletData.address, walletCount + 1, isFirst, walletData.publicKey, walletData.apiSecret, walletData.minerID]
    );

    await connection.commit();
    connection.release();

    res.status(201).json({
      ...walletData,
      walletName: defaultName,
      isFirst: isFirst,
      seamlessCreation: hasExistingWallets && !passphrase
    });
  } catch (error: any) {
    await connection.rollback();
    connection.release();
    logger.error('Error creating blockchain wallet:', error);
    
    if (error.response?.data?.error) {
      res.status(error.response.status || 500).json({ error: error.response.data.error });
    } else {
      res.status(500).json({ error: 'Failed to create blockchain wallet' });
    }
  }
}

export async function retrieveBlockchainWallet(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const connection = await getConnection();
  
  try {
    const { address, passphrase, walletName } = req.body;
    const userId = req.user.id;
    
    if (!address || !passphrase) {
      connection.release();
      res.status(400).json({ error: 'Address and passphrase are required' });
      return;
    }

    // Check if wallet already exists for this user
    const [existingWallet] = await connection.execute(
      'SELECT id FROM user_blockchain_wallets WHERE user_id = ? AND wallet_address = ? AND is_active = TRUE',
      [userId, address]
    );

    if (Array.isArray(existingWallet) && existingWallet.length > 0) {
      connection.release();
      res.status(409).json({ error: 'This wallet address is already in your account' });
      return;
    }

    // Make request to blockchain API server with retry logic
    let response;
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        response = await axios.post(`${process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524'}/api/wallet/retrieve`, {
          address,
          passphrase
        }, {
          timeout: 15000, // Increased timeout
          headers: {
            'Content-Type': 'application/json'
          }
        });
        break; // Success, exit retry loop
      } catch (error: any) {
        attempts++;
        
        if (error.response?.status === 429) {
          const retryAfter = error.response.data?.retryAfter || 30;
          logger.warn(`Rate limited on retrieve, attempt ${attempts}/${maxAttempts}, retrying after ${retryAfter}s`);
          
          if (attempts < maxAttempts) {
            // Wait before retry (reduced time for better UX)
            await new Promise(resolve => setTimeout(resolve, Math.min(retryAfter * 1000, 10000)));
          } else {
            connection.release();
            res.status(429).json({ 
              error: 'Blockchain service is temporarily busy. Please try again in a few minutes.',
              retryAfter: Math.ceil(retryAfter / 60) // Convert to minutes
            });
            return;
          }
        } else if (error.response?.status === 404) {
          connection.release();
          res.status(404).json({ error: 'Wallet not found. Please check your mnemonic phrase or private key.' });
          return;
        } else {
          // Other error, don't retry
          throw error;
        }
      }
    }

    const walletData = response.data;

    await connection.beginTransaction();

    // Check how many wallets user already has
    const [existingWallets] = await connection.execute(
      'SELECT COUNT(*) as count FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );

    const walletCount = (existingWallets as any)[0].count;
    const defaultName = walletName || `Wallet ${walletCount + 1}`;
    const isFirst = walletCount === 0;

    // Save wallet to database with all details
    await connection.execute(
      `INSERT INTO user_blockchain_wallets 
       (user_id, wallet_name, wallet_address, wallet_order, is_primary, public_key, api_secret, miner_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, defaultName, address, walletCount + 1, isFirst, walletData.publicKey || null, walletData.apiSecret, walletData.minerID]
    );

    await connection.commit();
    connection.release();

    res.json({
      ...walletData,
      walletName: defaultName,
      isFirst: isFirst
    });
  } catch (error: any) {
    await connection.rollback();
    connection.release();
    logger.error('Error retrieving blockchain wallet:', error);
    
    if (error.response?.data?.error) {
      res.status(error.response.status || 500).json({ error: error.response.data.error });
    } else {
      res.status(500).json({ error: 'Failed to retrieve blockchain wallet' });
    }
  }
}

export async function getUserBlockchainWallets(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user.id;

    const wallets = await executeQuery(
      `SELECT id, wallet_name, wallet_address, wallet_order, is_primary, public_key, api_secret, miner_id, balance, created_at, updated_at 
       FROM user_blockchain_wallets 
       WHERE user_id = ? AND is_active = TRUE 
       ORDER BY wallet_order ASC`,
      [userId]
    );

    res.json({
      success: true,
      data: wallets
    });
  } catch (error: any) {
    logger.error('Error getting user blockchain wallets:', error);
    res.status(500).json({ error: 'Failed to get user wallets' });
  }
}

export async function updateWalletName(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user.id;
    const { walletId, newName } = req.body;

    if (!walletId || !newName) {
      res.status(400).json({ error: 'Wallet ID and new name are required' });
      return;
    }

    if (newName.length > 255) {
      res.status(400).json({ error: 'Wallet name is too long (max 255 characters)' });
      return;
    }

    const [result] = await executeQuery(
      'UPDATE user_blockchain_wallets SET wallet_name = ?, updated_at = NOW() WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [newName, walletId, userId]
    );

    if ((result as any).affectedRows === 0) {
      res.status(404).json({ error: 'Wallet not found or not owned by user' });
      return;
    }

    res.json({
      success: true,
      message: 'Wallet name updated successfully'
    });
  } catch (error: any) {
    logger.error('Error updating wallet name:', error);
    res.status(500).json({ error: 'Failed to update wallet name' });
  }
}

export async function setPrimaryWallet(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { walletId } = req.body;

    if (!walletId) {
      connection.release();
      res.status(400).json({ error: 'Wallet ID is required' });
      return;
    }

    await connection.beginTransaction();

    // First, remove primary status from all user's wallets
    await connection.execute(
      'UPDATE user_blockchain_wallets SET is_primary = FALSE WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );

    // Then set the selected wallet as primary
    const [result] = await connection.execute(
      'UPDATE user_blockchain_wallets SET is_primary = TRUE, updated_at = NOW() WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [walletId, userId]
    );

    if ((result as any).affectedRows === 0) {
      await connection.rollback();
      connection.release();
      res.status(404).json({ error: 'Wallet not found or not owned by user' });
      return;
    }

    await connection.commit();
    connection.release();

    res.json({
      success: true,
      message: 'Primary wallet updated successfully'
    });
  } catch (error: any) {
    await connection.rollback();
    connection.release();
    logger.error('Error setting primary wallet:', error);
    res.status(500).json({ error: 'Failed to set primary wallet' });
  }
}

export async function deleteWallet(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  console.log('[DELETE WALLET] Function called!');
  console.log('[DELETE WALLET] Full request body:', JSON.stringify(req.body));
  console.log('[DELETE WALLET] Request method:', req.method);
  console.log('[DELETE WALLET] Request URL:', req.url);
  
  const connection = await getConnection();
  
  try {
    const userId = req.user.id;
    const { walletId } = req.body;

    // Debug logging
    console.log('[DELETE WALLET DEBUG] User ID:', userId);
    console.log('[DELETE WALLET DEBUG] Request body:', JSON.stringify(req.body));
    console.log('[DELETE WALLET DEBUG] Wallet ID:', walletId);
    console.log('[DELETE WALLET DEBUG] Wallet ID type:', typeof walletId);

    if (!walletId) {
      console.log('[DELETE WALLET DEBUG] ERROR: No wallet ID provided');
      connection.release();
      res.status(400).json({ error: 'Wallet ID is required' });
      return;
    }

    await connection.beginTransaction();

    // Allow deletion of any wallet including the last one

    // Check if this wallet is primary
    const [walletInfo] = await connection.execute(
      'SELECT is_primary FROM user_blockchain_wallets WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [walletId, userId]
    );

    if (!Array.isArray(walletInfo) || walletInfo.length === 0) {
      await connection.rollback();
      connection.release();
      res.status(404).json({ error: 'Wallet not found or not owned by user' });
      return;
    }

    const isPrimary = (walletInfo[0] as any).is_primary;

    // Soft delete the wallet
    await connection.execute(
      'UPDATE user_blockchain_wallets SET is_active = FALSE, updated_at = NOW() WHERE id = ? AND user_id = ?',
      [walletId, userId]
    );

    // If this was the primary wallet, make the first remaining wallet primary
    if (isPrimary) {
      await connection.execute(
        `UPDATE user_blockchain_wallets 
         SET is_primary = TRUE, updated_at = NOW() 
         WHERE user_id = ? AND is_active = TRUE 
         ORDER BY wallet_order ASC 
         LIMIT 1`,
        [userId]
      );
    }

    await connection.commit();
    connection.release();

    res.json({
      success: true,
      message: 'Wallet deleted successfully'
    });
  } catch (error: any) {
    await connection.rollback();
    connection.release();
    logger.error('Error deleting wallet:', error);
    res.status(500).json({ error: 'Failed to delete wallet' });
  }
}

export async function updateWalletBalance(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user.id;
    const { walletId, balance } = req.body;

    if (!walletId || balance === undefined) {
      res.status(400).json({ error: 'Wallet ID and balance are required' });
      return;
    }

    const [result] = await executeQuery(
      'UPDATE user_blockchain_wallets SET balance = ?, last_balance_update = NOW() WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [balance, walletId, userId]
    );

    if ((result as any).affectedRows === 0) {
      res.status(404).json({ error: 'Wallet not found or not owned by user' });
      return;
    }

    res.json({
      success: true,
      message: 'Wallet balance updated successfully'
    });
  } catch (error: any) {
    logger.error('Error updating wallet balance:', error);
    res.status(500).json({ error: 'Failed to update wallet balance' });
  }
}

export async function syncWalletBalances(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user.id;

    // Get all user's wallets
    const wallets = await executeQuery(
      'SELECT id, wallet_address FROM user_blockchain_wallets WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );

    const balanceUpdates = [];

    // Fetch current balances from blockchain API
    for (const wallet of wallets as any[]) {
      try {
        const response = await axios.get(`${process.env.BLOCKCHAIN_API_URL || 'http://localhost:2524'}/api/blockchain/address/${wallet.wallet_address}`, {
          timeout: 5000
        });
        
        if (response.data && response.data.accountBalance !== undefined) {
          balanceUpdates.push({
            id: wallet.id,
            balance: response.data.accountBalance || 0
          });
        }
      } catch (error) {
        logger.warn(`Failed to fetch balance for wallet ${wallet.wallet_address}:`, error);
      }
    }

    // Update balances in database
    for (const update of balanceUpdates) {
      await executeQuery(
        'UPDATE user_blockchain_wallets SET balance = ?, last_balance_update = NOW() WHERE id = ?',
        [update.balance, update.id]
      );
    }

    res.json({
      success: true,
      message: 'Wallet balances synced successfully',
      updated: balanceUpdates.length
    });
  } catch (error: any) {
    logger.error('Error syncing wallet balances:', error);
    res.status(500).json({ error: 'Failed to sync wallet balances' });
  }
}

export async function getUnifiedBalance(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user.id;

    // Get user's mini-app balance (where mining rewards are credited)
    const [userBalance] = await executeQuery(
      'SELECT tokens, presale_tokens FROM users WHERE id = ?',
      [userId]
    );

    // Get primary blockchain wallet balance
    const [blockchainWallet] = await executeQuery(
      'SELECT wallet_address, balance, last_balance_update FROM user_blockchain_wallets WHERE user_id = ? AND is_primary = TRUE AND is_active = TRUE',
      [userId]
    );

    // Get today's mining rewards
    const [todayMining] = await executeQuery(
      'SELECT COALESCE(SUM(tokens_earned), 0) as today_mined FROM mobile_mining_sessions WHERE user_id = ? AND start_time >= CURDATE()',
      [userId]
    );

    // Get pending bridge transactions
    const [pendingBridges] = await executeQuery(
      'SELECT COALESCE(SUM(php_amount), 0) as pending_amount FROM token_bridge WHERE user_id = ? AND status = "PENDING" AND direction = "PHP_TO_PZPNY"',
      [userId]
    );

    const user = (userBalance as any)[0] || { tokens: 0, presale_tokens: 0 };
    const wallet = (blockchainWallet as any)[0] || { wallet_address: null, balance: 0, last_balance_update: null };
    const mining = (todayMining as any)[0] || { today_mined: 0 };
    const pending = (pendingBridges as any)[0] || { pending_amount: 0 };

    res.json({
      success: true,
      data: {
        // Mini-app balance (game activities, referrals, tasks, etc.)
        mini_app: {
          balance: parseFloat(user.tokens) || 0,
          presale_balance: parseFloat(user.presale_tokens) || 0,
          today_mined: parseFloat(mining.today_mined) || 0,
          description: "Game balance from tasks, referrals, and other activities"
        },
        // Blockchain wallet balance (mining rewards go here)
        blockchain: {
          balance: parseFloat(wallet.balance) || 0,
          wallet_address: wallet.wallet_address,
          last_updated: wallet.last_balance_update,
          description: "Blockchain wallet balance including mining rewards"
        },
        // Bridge information
        bridge: {
          pending_transfers: parseFloat(pending.pending_amount) || 0,
          description: "Tokens being transferred to blockchain"
        },
        // Total available (mini-app + blockchain)
        total: {
          available: (parseFloat(user.tokens) || 0) + (parseFloat(wallet.balance) || 0),
          description: "Total tokens across all balances"
        },
        // Explanation for users
        explanation: {
          why_different: "Mining rewards are now credited directly to your blockchain wallet. Game balance includes tokens from other activities.",
          how_to_transfer: "Mining tokens go directly to blockchain wallet. Use Bridge to transfer between game balance and blockchain wallet."
        }
      }
    });
  } catch (error: any) {
    logger.error('Error getting unified balance:', error);
    res.status(500).json({ error: 'Failed to get unified balance' });
  }
}