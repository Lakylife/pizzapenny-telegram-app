// services/verifyBlockchainTransactions.ts
import { TonClient, Address } from '@ton/ton';
import { executeQuery, getConnection } from '../config/database';
import { logger } from '../utils/logger';

/**
 * Service for verifying transactions on the TON blockchain
 */
export const blockchainVerificationService = {
  client: new TonClient({
    endpoint: process.env.TON_ENDPOINT || 'https://toncenter.com/api/v2/jsonRPC',
    apiKey: process.env.TON_API_KEY
  }),

  /**
   * Verify a pending presale transaction on the TON blockchain
   * @param transactionHash Hash of transaction to verify
   * @param expectedAmount Expected TON amount
   * @param expectedPayload Base64 encoded payload that should be in the transaction
   * @returns Whether transaction is verified
   */
  async verifyPresaleTransaction(
    transactionHash: string,
    expectedAmount: number,
    expectedPayload: string
  ): Promise<boolean> {
    try {
      // Get our presale wallet address
      const presaleWalletAddress = process.env.PRESALE_WALLET_ADDRESS || '';
      if (!presaleWalletAddress) {
        logger.error('PRESALE_WALLET_ADDRESS not configured');
        return false;
      }

      // Get transactions to our wallet
      const transactions = await this.client.getTransactions(Address.parse(presaleWalletAddress), {
        limit: 100
      });

      // Find the specific transaction
      for (const tx of transactions) {
        // Check if hash matches
        if (tx.hash().toString('hex') === transactionHash) {
          const inMsg = tx.inMessage;
          
          // Verify it's an internal message with proper amount and payload
          if (inMsg && inMsg.info.type === 'internal') {
            const amount = parseFloat(inMsg.info.value.coins.toString()) / 1e9; // Convert from nanoTON to TON
            
            // Get comment/payload from transaction
            let txPayload = '';
            if (inMsg.body.bits.length > 0) {
              const cell = inMsg.body;
              // Skip the op code (32 bits)
              txPayload = cell.beginParse().skip(32).loadBuffer(cell.bits.length / 8).toString();
            }
            
            // Verify amount and payload
            const amountMatches = Math.abs(amount - expectedAmount) < 0.0001; // Allow small rounding differences
            const payloadMatches = txPayload === expectedPayload;
            
            if (amountMatches && payloadMatches) {
              return true;
            } else {
              logger.warn(`Transaction verification failed. Amount match: ${amountMatches}, Payload match: ${payloadMatches}`);
            }
          }
        }
      }
      
      logger.warn(`Transaction ${transactionHash} not found or verification failed`);
      return false;
    } catch (error) {
      logger.error('Error verifying blockchain transaction:', error);
      return false;
    }
  },

  /**
   * Process all pending presale transactions and verify them on the blockchain
   */
  async processAllPendingPresaleTransactions(): Promise<void> {
    const connection = await getConnection();
    
    try {
      // Get all pending presale transactions
      const pendingTransactions = await executeQuery(`
        SELECT 
          p.id, p.user_id, p.tokens_purchased, p.amount_ton, 
          p.transaction_hash
        FROM presale_purchases p
        WHERE p.status = 'pending' AND p.transaction_hash IS NOT NULL
        LIMIT 100
      `);
      
      logger.info(`Found ${pendingTransactions.length} pending presale transactions to verify`);
      
      for (const tx of pendingTransactions) {
        await connection.beginTransaction();
        
        try {
          // Create payload - same format as used when creating transaction
          // Removed presale_round from payload as the column doesn't exist in the database
          const payload = Buffer.from(`presale:${tx.id}:${tx.user_id}`).toString('base64');
          
          // Verify the transaction
          const isVerified = await this.verifyPresaleTransaction(
            tx.transaction_hash,
            parseFloat(tx.amount_ton),
            payload
          );
          
          if (isVerified) {
            logger.info(`Transaction ${tx.transaction_hash} verified successfully`);
            
            // Update transaction status to completed
            await connection.execute(
              `UPDATE presale_purchases 
               SET status = 'completed', completed_at = NOW() 
               WHERE id = ?`,
              [tx.id]
            );
            
            // Update user presale tokens balance
            await connection.execute(
              `UPDATE users 
               SET presale_tokens = presale_tokens + ?, updated_at = NOW() 
               WHERE id = ?`,
              [tx.tokens_purchased, tx.user_id]
            );
            
            // TODO: Add any additional logic for presale rewards, achievements, etc.
            
            await connection.commit();
            logger.info(`Transaction ${tx.id} processed and marked as completed`);
          } else {
            // If transaction not verified, leave as pending for now
            await connection.rollback();
            logger.warn(`Transaction ${tx.id} verification failed, keeping as pending`);
          }
        } catch (error) {
          await connection.rollback();
          logger.error(`Error processing transaction ${tx.id}:`, error);
        }
      }
    } catch (error) {
      logger.error('Error processing pending presale transactions:', error);
    } finally {
      connection.release();
    }
  },
  
  /**
   * Setup a cron job to regularly verify pending transactions
   * @param intervalMinutes How often to run the verification (in minutes)
   */
  setupPeriodicVerification(intervalMinutes: number = 5): NodeJS.Timeout {
    const intervalMs = intervalMinutes * 60 * 1000;
    
    logger.info(`Setting up periodic blockchain transaction verification every ${intervalMinutes} minutes`);
    
    return setInterval(() => {
      this.processAllPendingPresaleTransactions()
        .catch(error => logger.error('Error in periodic transaction verification:', error));
    }, intervalMs);
  }
};

// Export a singleton instance
export default blockchainVerificationService;