-- Add missing columns to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(10) DEFAULT 'en';
ALTER TABLE users ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN DEFAULT TRUE;

-- Update existing users to have notifications enabled by default
UPDATE users SET notifications_enabled = TRUE WHERE notifications_enabled IS NULL;

-- Add seller_wallet to shop_listings table for P2P transactions
ALTER TABLE shop_listings ADD COLUMN IF NOT EXISTS seller_wallet VARCHAR(255) DEFAULT NULL;