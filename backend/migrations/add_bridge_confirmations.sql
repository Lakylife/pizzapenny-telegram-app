-- Add confirmations column to token_bridge table
-- Run with: mysql -u root -p your_database < add_bridge_confirmations.sql

ALTER TABLE token_bridge 
ADD COLUMN confirmations INT DEFAULT 0 COMMENT 'Number of blockchain confirmations (0-20)';

-- Add index for faster queries on pending transactions
CREATE INDEX idx_bridge_status_hash ON token_bridge(status, bridge_tx_hash);

-- Update any existing COMPLETED transactions to have full confirmations
UPDATE token_bridge 
SET confirmations = 20 
WHERE status = 'COMPLETED' AND confirmations = 0;