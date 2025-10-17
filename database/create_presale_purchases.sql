-- Create presale_purchases table
CREATE TABLE IF NOT EXISTS presale_purchases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  tokens_purchased BIGINT NOT NULL,
  amount_ton DECIMAL(18,8) NOT NULL,
  payment_address VARCHAR(255) NOT NULL,
  transaction_hash VARCHAR(255) DEFAULT NULL,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'pending',
  completed_at TIMESTAMP DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status),
  INDEX idx_transaction_hash (transaction_hash)
);