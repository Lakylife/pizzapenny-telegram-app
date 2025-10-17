-- Token Bridge System Implementation
-- Vytvoření tabulky pro bridge transakce mezi PZPNY a ₱

CREATE TABLE IF NOT EXISTS token_bridge (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    blockchain_address VARCHAR(255),
    pzpny_amount DECIMAL(20,8) NOT NULL,
    php_amount DECIMAL(20,8) NOT NULL,
    bridge_tx_hash VARCHAR(255),
    direction ENUM('PZPNY_TO_PHP', 'PHP_TO_PZPNY') NOT NULL,
    status ENUM('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED') DEFAULT 'PENDING',
    exchange_rate DECIMAL(10,6) DEFAULT 1.000000,
    fee_amount DECIMAL(20,8) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    error_message TEXT NULL,
    
    INDEX idx_user_id (user_id),
    INDEX idx_blockchain_address (blockchain_address),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Rozšíření users tabulky pro blockchain integraci
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS blockchain_address VARCHAR(255) NULL,
ADD COLUMN IF NOT EXISTS total_mined DECIMAL(20,8) DEFAULT 0,
ADD COLUMN IF NOT EXISTS mining_power INT DEFAULT 1,
ADD COLUMN IF NOT EXISTS bridge_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS mobile_mining_enabled BOOLEAN DEFAULT TRUE;

-- Tabulka pro mobile mining statistiky
CREATE TABLE IF NOT EXISTS mobile_mining_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    session_type ENUM('TELEGRAM', 'MOBILE_APP', 'VALIDATOR') NOT NULL,
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP NULL,
    blocks_validated INT DEFAULT 0,
    transactions_verified INT DEFAULT 0,
    tokens_earned DECIMAL(20,8) DEFAULT 0,
    mining_power_used INT DEFAULT 1,
    device_info JSON,
    
    INDEX idx_user_id (user_id),
    INDEX idx_session_type (session_type),
    INDEX idx_start_time (start_time),
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tabulka pro unified token balances (kombinuje PZPNY + ₱)
CREATE TABLE IF NOT EXISTS unified_balances (
    user_id INT PRIMARY KEY,
    pzpny_balance DECIMAL(20,8) DEFAULT 0,
    php_balance DECIMAL(20,8) DEFAULT 0,
    total_balance DECIMAL(20,8) GENERATED ALWAYS AS (pzpny_balance + php_balance) STORED,
    last_sync_blockchain TIMESTAMP NULL,
    last_sync_database TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tabulka pro cross-platform staking
CREATE TABLE IF NOT EXISTS cross_stakes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    stake_type ENUM('DATABASE', 'BLOCKCHAIN', 'HYBRID') NOT NULL,
    amount DECIMAL(20,8) NOT NULL,
    token_type ENUM('PZPNY', 'PHP') NOT NULL,
    period_months INT NOT NULL,
    apy DECIMAL(5,2) NOT NULL,
    blockchain_tx_hash VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    matures_at TIMESTAMP NOT NULL,
    claimed_at TIMESTAMP NULL,
    status ENUM('ACTIVE', 'MATURED', 'CLAIMED', 'CANCELLED') DEFAULT 'ACTIVE',
    
    INDEX idx_user_id (user_id),
    INDEX idx_stake_type (stake_type),
    INDEX idx_status (status),
    INDEX idx_matures_at (matures_at),
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Konfigurace pro bridge systém
CREATE TABLE IF NOT EXISTS bridge_config (
    id INT PRIMARY KEY AUTO_INCREMENT,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT NOT NULL,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Výchozí konfigurace
INSERT INTO bridge_config (config_key, config_value, description) VALUES
('exchange_rate_pzpny_to_php', '1.0', 'Kurz převodu PZPNY na ₱'),
('bridge_fee_percentage', '0.5', 'Poplatek za bridge transakci v %'),
('min_bridge_amount', '100', 'Minimální částka pro bridge'),
('max_bridge_amount', '1000000', 'Maximální částka pro bridge'),
('bridge_enabled', 'true', 'Zda je bridge systém aktivní'),
('mobile_mining_enabled', 'true', 'Zda je mobile mining aktivní'),
('telegram_mining_reward_rate', '0.1', 'Odměna za Telegram mining na blok')
ON DUPLICATE KEY UPDATE config_value = VALUES(config_value);