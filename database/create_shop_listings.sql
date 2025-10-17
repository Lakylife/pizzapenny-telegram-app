-- Create shop_listings table if not exists
CREATE TABLE IF NOT EXISTS shop_listings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,
  amount BIGINT NOT NULL,
  price DECIMAL(18,8) NOT NULL,
  price_per_token DECIMAL(18,8) NOT NULL,
  status ENUM('active', 'sold', 'cancelled') DEFAULT 'active',
  seller_wallet VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  sold_at TIMESTAMP NULL,
  buyer_id INT DEFAULT NULL,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_status (status),
  INDEX idx_seller_id (seller_id),
  INDEX idx_buyer_id (buyer_id),
  INDEX idx_created_at (created_at)
);

-- Add missing columns to token_transactions table
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS seller_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS buyer_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS listing_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS price DECIMAL(18,8) DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS fee DECIMAL(18,8) DEFAULT NULL;