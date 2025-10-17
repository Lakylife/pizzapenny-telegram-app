-- Database schema for user blockchain wallets management
-- This allows users to have multiple blockchain wallets with custom names

CREATE TABLE IF NOT EXISTS user_blockchain_wallets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  wallet_name VARCHAR(255) NOT NULL DEFAULT 'Wallet 1',
  wallet_address VARCHAR(255) NOT NULL,
  wallet_order INT NOT NULL DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  is_primary BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_wallet_address (user_id, wallet_address),
  INDEX idx_user_active (user_id, is_active),
  INDEX idx_user_primary (user_id, is_primary)
);

-- Add some sample data structure (commented out for safety)
-- INSERT INTO user_blockchain_wallets (user_id, wallet_name, wallet_address, wallet_order, is_primary) 
-- VALUES (1, 'Wallet 1', 'sample_address_1', 1, TRUE);