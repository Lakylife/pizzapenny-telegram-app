-- database/add_blockchain_wallets.sql - Blockchain wallet storage
-- Add blockchain wallet support to users

-- Add blockchain wallet fields to users table
ALTER TABLE users ADD COLUMN blockchain_address VARCHAR(255) NULL AFTER email;
ALTER TABLE users ADD COLUMN blockchain_public_key VARCHAR(255) NULL AFTER blockchain_address;
ALTER TABLE users ADD COLUMN blockchain_miner_id VARCHAR(255) NULL AFTER blockchain_public_key;
ALTER TABLE users ADD COLUMN blockchain_wallet_created_at TIMESTAMP NULL AFTER blockchain_miner_id;

-- Create blockchain_wallets table for additional security and tracking
CREATE TABLE blockchain_wallets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    blockchain_address VARCHAR(255) NOT NULL UNIQUE,
    public_key VARCHAR(255) NOT NULL,
    miner_id VARCHAR(255) NOT NULL,
    balance DECIMAL(20, 8) DEFAULT 0.00000000,
    last_balance_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_blockchain_address (blockchain_address),
    INDEX idx_miner_id (miner_id)
) ENGINE=InnoDB;

-- Create blockchain_transactions table for tracking blockchain operations
CREATE TABLE blockchain_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    wallet_id INT NOT NULL,
    transaction_hash VARCHAR(255) NOT NULL UNIQUE,
    transaction_type ENUM('SEND', 'RECEIVE', 'MINING', 'BRIDGE_DEPOSIT', 'BRIDGE_WITHDRAWAL') NOT NULL,
    amount DECIMAL(20, 8) NOT NULL,
    fee DECIMAL(20, 8) DEFAULT 0.00000000,
    from_address VARCHAR(255),
    to_address VARCHAR(255),
    block_index INT,
    confirmations INT DEFAULT 0,
    status ENUM('PENDING', 'CONFIRMED', 'FAILED') DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (wallet_id) REFERENCES blockchain_wallets(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_wallet_id (wallet_id),
    INDEX idx_transaction_hash (transaction_hash),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- Update bridge tables to reference blockchain wallets
ALTER TABLE token_bridge ADD COLUMN blockchain_wallet_id INT NULL AFTER user_id;
ALTER TABLE token_bridge ADD FOREIGN KEY (blockchain_wallet_id) REFERENCES blockchain_wallets(id) ON DELETE SET NULL;

-- Add indexes for better performance
ALTER TABLE token_bridge ADD INDEX idx_blockchain_wallet_id (blockchain_wallet_id);

-- Update mobile_mining_sessions to include blockchain wallet
ALTER TABLE mobile_mining_sessions ADD COLUMN blockchain_wallet_id INT NULL AFTER user_id;
ALTER TABLE mobile_mining_sessions ADD FOREIGN KEY (blockchain_wallet_id) REFERENCES blockchain_wallets(id) ON DELETE SET NULL;
ALTER TABLE mobile_mining_sessions ADD INDEX idx_blockchain_wallet_id (blockchain_wallet_id);