-- Add validator tables for P Token staking
-- add_validator_tables.sql

-- Table for user validator records
CREATE TABLE IF NOT EXISTS user_validators (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    p_token_address VARCHAR(255) NOT NULL,
    staked_amount DECIMAL(20, 8) NOT NULL DEFAULT 0,
    validator_weight DECIMAL(10, 4) NOT NULL DEFAULT 0,
    total_rewards_earned DECIMAL(20, 8) NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_validator (user_id, p_token_address),
    INDEX idx_user_validators_user_id (user_id),
    INDEX idx_user_validators_address (p_token_address),
    INDEX idx_user_validators_active (is_active)
);

-- Table for validator transaction history
CREATE TABLE IF NOT EXISTS validator_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    transaction_type ENUM('bridge_and_stake', 'unstake', 'reward_claim') DEFAULT 'bridge_and_stake',
    pzpny_amount DECIMAL(20, 8) NOT NULL DEFAULT 0,
    p_tokens_staked DECIMAL(20, 8) NOT NULL DEFAULT 0,
    transaction_id VARCHAR(255),
    blockchain_tx_hash VARCHAR(255),
    status ENUM('pending', 'confirmed', 'failed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_validator_tx_user_id (user_id),
    INDEX idx_validator_tx_type (transaction_type),
    INDEX idx_validator_tx_status (status),
    INDEX idx_validator_tx_created (created_at)
);

-- Add P Token configuration to existing user_blockchain_wallets if not exists
-- (This should already exist, but adding for completeness)
-- ALTER TABLE user_blockchain_wallets 
-- MODIFY COLUMN blockchain_type ENUM('ETH', 'TON', 'TRX', 'SOL', 'P_TOKEN') NOT NULL;