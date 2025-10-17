-- Add notifications_enabled column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN DEFAULT TRUE;

-- Add seller_wallet to shop_listings table for P2P transactions
ALTER TABLE shop_listings ADD COLUMN IF NOT EXISTS seller_wallet VARCHAR(255) DEFAULT NULL;

-- Add missing columns to token_transactions table
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS seller_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS buyer_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS listing_id INT DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS price DECIMAL(18,8) DEFAULT NULL;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS fee DECIMAL(18,8) DEFAULT NULL;

-- Add foreign key constraints
ALTER TABLE token_transactions ADD CONSTRAINT fk_seller_id FOREIGN KEY (seller_id) REFERENCES users(id);
ALTER TABLE token_transactions ADD CONSTRAINT fk_buyer_id FOREIGN KEY (buyer_id) REFERENCES users(id);
ALTER TABLE token_transactions ADD CONSTRAINT fk_listing_id FOREIGN KEY (listing_id) REFERENCES shop_listings(id);

-- Update existing data
UPDATE users SET notifications_enabled = TRUE WHERE notifications_enabled IS NULL;