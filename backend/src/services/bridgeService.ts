import { executeQuery } from '../config/database';

export async function markStaleBridgesAsFailed(): Promise<void> {
  const query = `
    UPDATE token_bridge 
    SET status = 'FAILED', updated_at = NOW()
    WHERE status = 'PENDING' 
    AND created_at < NOW() - INTERVAL 24 HOUR
  `;
  try {
    await executeQuery(query);
    console.log('Marked stale bridge transactions as FAILED');
  } catch (error) {
    console.error('Error marking stale bridge transactions:', error);
    throw error;
  }
}

// Batch processing for token_bridge queries
export async function getPendingBridges(limit: number = 100, offset: number = 0): Promise<any[]> {
  const query = `
    SELECT id, user_id, bridge_tx_hash, pzpny_amount, php_amount, direction, blockchain_address 
    FROM token_bridge 
    WHERE status = 'PENDING' 
    AND bridge_tx_hash IS NOT NULL 
    AND bridge_tx_hash != 'pending'
    LIMIT ? OFFSET ?
  `;
  try {
    const bridges = await executeQuery(query, [limit, offset]);
    console.log(`Fetched ${bridges.length} pending bridges (offset: ${offset})`);
    return bridges;
  } catch (error) {
    console.error('Error fetching pending bridges:', error);
    throw error;
  }
}