// services/bridgeConfirmationService.ts - Bridge Transaction Confirmation Service
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from '../controllers/notificationsController';
import axios from 'axios';

const BLOCKCHAIN_API_URL = process.env.BLOCKCHAIN_API_URL || 'http://127.0.0.1:2524';
const REQUIRED_CONFIRMATIONS = 20;

interface PendingBridge {
  id: number;
  user_id: number;
  bridge_tx_hash: string;
  pzpny_amount: number;
  php_amount: number;
  direction: string;
  blockchain_address: string;
}

class BridgeConfirmationService {
  private static instance: BridgeConfirmationService;
  private isRunning = false;
  private intervalId: NodeJS.Timeout | null = null;

  static getInstance(): BridgeConfirmationService {
    if (!BridgeConfirmationService.instance) {
      BridgeConfirmationService.instance = new BridgeConfirmationService();
    }
    return BridgeConfirmationService.instance;
  }

  // Start the confirmation checking service
  start(intervalMs: number = 30000) { // Check every 30 seconds
    if (this.isRunning) {
      console.log('[BRIDGE_CONFIRMATION] Service already running');
      return;
    }

    console.log('[BRIDGE_CONFIRMATION] Starting bridge confirmation service');
    this.isRunning = true;
    
    // Run immediately, then set interval
    this.checkPendingBridges();
    this.intervalId = setInterval(() => {
      this.checkPendingBridges();
    }, intervalMs);
  }

  // Stop the confirmation checking service
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('[BRIDGE_CONFIRMATION] Bridge confirmation service stopped');
  }

  // Check all pending bridge transactions for confirmations
  private async checkPendingBridges() {
    try {
      // Get all pending bridge transactions with transaction hashes
      const pendingBridges = await executeQuery(`
        SELECT id, user_id, bridge_tx_hash, pzpny_amount, php_amount, direction, blockchain_address
        FROM token_bridge 
        WHERE status = 'PENDING' 
        AND bridge_tx_hash IS NOT NULL 
        AND bridge_tx_hash != 'pending'
        ORDER BY created_at ASC
        LIMIT 50
      `) as PendingBridge[];

      if (pendingBridges.length === 0) {
        console.log('[BRIDGE_CONFIRMATION] No pending bridges to check');
        return;
      }

      console.log(`[BRIDGE_CONFIRMATION] Checking ${pendingBridges.length} pending bridge transactions`);

      for (const bridge of pendingBridges) {
        await this.checkSingleBridge(bridge);
        // Small delay between checks to avoid overwhelming the API
        await new Promise(resolve => setTimeout(resolve, 100));
      }

    } catch (error) {
      console.error('[BRIDGE_CONFIRMATION] Error checking pending bridges:', error);
    }
  }

  // Check a single bridge transaction for confirmations
  private async checkSingleBridge(bridge: PendingBridge) {
    try {
      console.log(`[BRIDGE_CONFIRMATION] Checking bridge ${bridge.id} with tx hash: ${bridge.bridge_tx_hash}`);

      // Get transaction status from blockchain API
      const response = await axios.get(`${BLOCKCHAIN_API_URL}/api/transaction/${bridge.bridge_tx_hash}`, {
        timeout: 10000
      });

      const txData = response.data;
      
      if (!txData) {
        console.log(`[BRIDGE_CONFIRMATION] Transaction ${bridge.bridge_tx_hash} not found yet`);
        return;
      }

      // Check if transaction is confirmed (in a block)
      if (txData.blockHash && txData.confirmations !== undefined) {
        const confirmations = parseInt(txData.confirmations) || 0;
        console.log(`[BRIDGE_CONFIRMATION] Bridge ${bridge.id} has ${confirmations}/${REQUIRED_CONFIRMATIONS} confirmations`);

        if (confirmations >= REQUIRED_CONFIRMATIONS) {
          // Transaction is fully confirmed
          await this.markBridgeCompleted(bridge, confirmations);
        } else {
          // Update confirmation count if needed
          await this.updateBridgeConfirmations(bridge.id, confirmations);
        }
      } else {
        console.log(`[BRIDGE_CONFIRMATION] Bridge ${bridge.id} transaction not yet mined`);
      }

    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log(`[BRIDGE_CONFIRMATION] Transaction ${bridge.bridge_tx_hash} not found in blockchain yet`);
      } else {
        console.error(`[BRIDGE_CONFIRMATION] Error checking bridge ${bridge.id}:`, {
          error: error.message,
          status: error.response?.status,
          bridgeId: bridge.id,
          txHash: bridge.bridge_tx_hash
        });
      }
    }
  }

  // Mark a bridge transaction as completed
  private async markBridgeCompleted(bridge: PendingBridge, confirmations: number) {
    const connection = await getConnection();
    
    try {
      await connection.beginTransaction();

      // Update bridge status to completed
      await connection.execute(
        'UPDATE token_bridge SET status = "COMPLETED", completed_at = NOW(), confirmations = ? WHERE id = ?',
        [confirmations, bridge.id]
      );

      await connection.commit();

      console.log(`[BRIDGE_CONFIRMATION] Bridge ${bridge.id} marked as COMPLETED with ${confirmations} confirmations`);

      // Create success notification
      const direction = bridge.direction === 'GAME_TO_BLOCKCHAIN' ? 'to blockchain' : 
                       bridge.direction === 'PZPNY_TO_PHP' ? 'from PZPNY to ₱' : 'from ₱ to PZPNY';
      
      const amount = bridge.direction === 'GAME_TO_BLOCKCHAIN' ? bridge.pzpny_amount : 
                    bridge.direction === 'PZPNY_TO_PHP' ? bridge.php_amount : bridge.pzpny_amount;

      await createNotification(
        bridge.user_id,
        `Bridge transaction confirmed! ${amount.toFixed(2)} tokens successfully bridged ${direction} (${confirmations}/20 confirmations)`,
        'success'
      );

    } catch (error) {
      await connection.rollback();
      console.error(`[BRIDGE_CONFIRMATION] Error marking bridge ${bridge.id} as completed:`, error);
    }
  }

  // Update bridge confirmation count
  private async updateBridgeConfirmations(bridgeId: number, confirmations: number) {
    try {
      await executeQuery(
        'UPDATE token_bridge SET confirmations = ? WHERE id = ?',
        [confirmations, bridgeId]
      );
      
      console.log(`[BRIDGE_CONFIRMATION] Updated bridge ${bridgeId} confirmations to ${confirmations}/${REQUIRED_CONFIRMATIONS}`);
    } catch (error) {
      console.error(`[BRIDGE_CONFIRMATION] Error updating confirmations for bridge ${bridgeId}:`, error);
    }
  }

  // Manually check a specific bridge transaction
  async checkSpecificBridge(bridgeId: number): Promise<boolean> {
    try {
      const bridges = await executeQuery(`
        SELECT id, user_id, bridge_tx_hash, pzpny_amount, php_amount, direction, blockchain_address
        FROM token_bridge 
        WHERE id = ? AND status = 'PENDING'
      `, [bridgeId]) as PendingBridge[];

      if (bridges.length === 0) {
        console.log(`[BRIDGE_CONFIRMATION] Bridge ${bridgeId} not found or not pending`);
        return false;
      }

      await this.checkSingleBridge(bridges[0]);
      return true;
    } catch (error) {
      console.error(`[BRIDGE_CONFIRMATION] Error checking specific bridge ${bridgeId}:`, error);
      return false;
    }
  }

  // Get service status
  getStatus() {
    return {
      isRunning: this.isRunning,
      requiredConfirmations: REQUIRED_CONFIRMATIONS,
      blockchainApiUrl: BLOCKCHAIN_API_URL
    };
  }
}

export default BridgeConfirmationService;