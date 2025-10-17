// services/tonService.ts
import { TonClient, WalletContractV4, internal } from '@ton/ton';
import { toNano, Address, beginCell, Cell } from '@ton/core';
import { mnemonicToPrivateKey } from '@ton/crypto';
import { getPool } from '../db';
import { redis } from './redisService';

interface TransactionResult {
  success: boolean;
  transactionId?: string;
  error?: string;
}

interface PremiumPurchase {
  userId: number;
  plan: 'monthly' | 'quarterly' | 'yearly';
  amount: string;
  transactionId: string;
}

export const tonService = {
  client: new TonClient({
    endpoint: process.env.TON_ENDPOINT || 'https://toncenter.com/api/v2/jsonRPC',
    apiKey: process.env.TON_API_KEY
  }),

  async initWallet() {
    const mnemonic = process.env.TON_WALLET_MNEMONIC?.split(' ');
    if (!mnemonic) {
      throw new Error('TON wallet mnemonic not configured');
    }

    const key = await mnemonicToPrivateKey(mnemonic);
    const wallet = WalletContractV4.create({
      publicKey: key.publicKey,
      workchain: 0
    });

    return { wallet, key };
  },

  async getWalletAddress(): Promise<string> {
    const { wallet } = await this.initWallet();
    return wallet.address.toString();
  },

  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.client.getBalance(Address.parse(address));
      return balance.toString();
    } catch (error) {
      console.error('Error getting balance:', error);
      return '0';
    }
  },

  async verifyTransaction(transactionId: string, expectedAmount: string, fromAddress: string): Promise<boolean> {
    try {
      // Check cache first
      const cacheKey = `tx_verified_${transactionId}`;
      const cached = await redis.get(cacheKey);
      if (cached) return cached === 'true';

      // In production, you would query the blockchain for the transaction
      // For now, we'll implement a basic verification
      const walletAddress = await this.getWalletAddress();
      
      // This is a placeholder - in production, query the actual transaction
      const transactions = await this.client.getTransactions(Address.parse(walletAddress), {
        limit: 100
      });

      for (const tx of transactions) {
        if (tx.hash() === transactionId) {
          const inMsg = tx.inMessage;
          if (inMsg && inMsg.info.type === 'internal') {
            const amount = inMsg.info.value.coins;
            const sender = inMsg.info.src?.toString();
            
            if (amount.toString() === expectedAmount && sender === fromAddress) {
              await redis.setex(cacheKey, 3600, 'true');
              return true;
            }
          }
        }
      }

      await redis.setex(cacheKey, 3600, 'false');
      return false;
    } catch (error) {
      console.error('Error verifying transaction:', error);
      return false;
    }
  },

  async processPremiumPurchase(purchase: PremiumPurchase): Promise<TransactionResult> {
    try {
      // Verify the transaction
      const expectedAmount = this.getPremiumPrice(purchase.plan);
      const userWallet = await this.getUserWallet(purchase.userId);
      
      if (!userWallet) {
        return { success: false, error: 'User wallet not found' };
      }

      const isValid = await this.verifyTransaction(
        purchase.transactionId,
        expectedAmount,
        userWallet.address
      );

      if (!isValid) {
        return { success: false, error: 'Invalid transaction' };
      }

      // Update user's premium status
      const pool = await getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        // Calculate expiry date
        const expiryDate = this.calculateExpiryDate(purchase.plan);

        // Update user
        await conn.execute(
          `UPDATE users 
           SET is_premium = true, 
               premium_expires_at = ?,
               premium_transaction_id = ?
           WHERE id = ?`,
          [expiryDate, purchase.transactionId, purchase.userId]
        );

        // Record transaction
        await conn.execute(
          `INSERT INTO premium_purchases (user_id, plan, amount, transaction_id, expires_at)
           VALUES (?, ?, ?, ?, ?)`,
          [purchase.userId, purchase.plan, purchase.amount, purchase.transactionId, expiryDate]
        );

        await conn.commit();

        // Clear cache
        await redis.del(`user_${purchase.userId}`);
        await redis.del(`user_premium_${purchase.userId}`);

        return { success: true, transactionId: purchase.transactionId };
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    } catch (error) {
      console.error('Error processing premium purchase:', error);
      return { success: false, error: 'Failed to process purchase' };
    }
  },

  async sendTokens(toAddress: string, amount: string, comment?: string): Promise<TransactionResult> {
    try {
      const { wallet, key } = await this.initWallet();
      
      const seqno = await wallet.getSeqno(this.client.provider(wallet.address));
      
      const transfer = wallet.createTransfer({
        seqno,
        secretKey: key.secretKey,
        messages: [
          internal({
            to: toAddress,
            value: toNano(amount),
            body: comment ? beginCell().storeUint(0, 32).storeStringTail(comment).endCell() : undefined,
          })
        ]
      });

      const result = await wallet.send(this.client.provider(wallet.address), transfer);
      
      return { 
        success: true, 
        transactionId: result.toString() 
      };
    } catch (error) {
      console.error('Error sending tokens:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to send tokens' 
      };
    }
  },

  async createPaymentLink(amount: string, payload: string): Promise<string> {
    const walletAddress = await this.getWalletAddress();
    const encodedPayload = Buffer.from(payload).toString('base64');
    
    return `ton://transfer/${walletAddress}?amount=${toNano(amount)}&bin=${encodedPayload}`;
  },

  async getUserWallet(userId: number): Promise<{ address: string } | null> {
    const pool = await getPool();
    const [rows] = await pool.execute(
      'SELECT ton_wallet_address FROM users WHERE id = ?',
      [userId]
    );

    if (rows.length > 0 && rows[0].ton_wallet_address) {
      return { address: rows[0].ton_wallet_address };
    }

    return null;
  },

  async saveUserWallet(userId: number, address: string): Promise<void> {
    const pool = await getPool();
    await pool.execute(
      'UPDATE users SET ton_wallet_address = ? WHERE id = ?',
      [address, userId]
    );
    
    await redis.del(`user_${userId}`);
  },

  getPremiumPrice(plan: 'monthly' | 'quarterly' | 'yearly'): string {
    const prices = {
      monthly: '10',
      quarterly: '25',
      yearly: '80'
    };
    return prices[plan];
  },

  calculateExpiryDate(plan: 'monthly' | 'quarterly' | 'yearly'): Date {
    const now = new Date();
    const days = {
      monthly: 30,
      quarterly: 90,
      yearly: 365
    };
    
    now.setDate(now.getDate() + days[plan]);
    return now;
  },

  async checkPremiumStatus(userId: number): Promise<boolean> {
    const cacheKey = `user_premium_${userId}`;
    const cached = await redis.get(cacheKey);
    if (cached !== null) return cached === 'true';

    const pool = await getPool();
    const [rows] = await pool.execute(
      'SELECT is_premium, premium_expires_at FROM users WHERE id = ?',
      [userId]
    );

    if (rows.length > 0) {
      const user = (rows as any)[0];
      const isPremium = user.is_premium && 
        (!user.premium_expires_at || new Date(user.premium_expires_at) > new Date());
      
      await redis.setex(cacheKey, 300, isPremium ? 'true' : 'false');
      return isPremium;
    }

    return false;
  },

  async processPresalePayment(
    userId: number,
    amount: string,
    transactionId: string,
    tokenAmount: number
  ): Promise<TransactionResult> {
    try {
      // Verify transaction
      const userWallet = await this.getUserWallet(userId);
      if (!userWallet) {
        return { success: false, error: 'User wallet not found' };
      }

      const isValid = await this.verifyTransaction(transactionId, amount, userWallet.address);
      if (!isValid) {
        return { success: false, error: 'Invalid transaction' };
      }

      // Record presale participation
      const pool = await getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        // Check if already participated with this transaction
        const [existing] = await conn.execute(
          'SELECT id FROM presale_participants WHERE transaction_id = ?',
          [transactionId]
        );

        if (existing.length > 0) {
          await conn.rollback();
          return { success: false, error: 'Transaction already processed' };
        }

        // Record participation
        await conn.execute(
          `INSERT INTO presale_participants (user_id, amount_paid, tokens_allocated, transaction_id)
           VALUES (?, ?, ?, ?)`,
          [userId, amount, tokenAmount, transactionId]
        );

        // Update presale stats
        await conn.execute(
          `UPDATE presale_info 
           SET current_raised = current_raised + ?,
               participants_count = participants_count + 1
           WHERE phase = 'CURRENT'`,
          [amount]
        );

        await conn.commit();

        // Clear cache
        await redis.del(`presale_stats`);
        await redis.del(`user_presale_${userId}`);

        return { success: true, transactionId };
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    } catch (error) {
      console.error('Error processing presale payment:', error);
      return { success: false, error: 'Failed to process payment' };
    }
  }
};