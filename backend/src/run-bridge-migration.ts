// run-bridge-migration.ts - Add confirmations column to token_bridge table
import { executeQuery, getConnection } from './config/database';

async function runBridgeMigration() {
  try {
    console.log('Starting bridge migration...');

    // Add confirmations column
    await executeQuery(`
      ALTER TABLE token_bridge 
      ADD COLUMN IF NOT EXISTS confirmations INT DEFAULT 0 COMMENT 'Number of blockchain confirmations (0-20)'
    `);
    console.log('Added confirmations column');

    // Add index for faster queries
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_bridge_status_hash ON token_bridge(status, bridge_tx_hash)
    `);
    console.log('Added index for status and hash');

    // Update existing COMPLETED transactions to have full confirmations
    const result = await executeQuery(`
      UPDATE token_bridge 
      SET confirmations = 20 
      WHERE status = 'COMPLETED' AND confirmations = 0
    `);
    console.log('Updated existing COMPLETED transactions with full confirmations:', result);

    console.log('Bridge migration completed successfully!');

  } catch (error) {
    console.error('Migration failed:', error);
  }
  
  process.exit(0);
}

runBridgeMigration();