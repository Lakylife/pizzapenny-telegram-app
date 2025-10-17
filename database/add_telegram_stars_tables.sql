-- database/add_telegram_stars_tables.sql
-- Create tables for Telegram Stars payment system

-- Add premium expiry column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_expires_at DATETIME NULL AFTER is_premium;

-- Premium payments table for Telegram Stars
CREATE TABLE IF NOT EXISTS premium_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  plan VARCHAR(20) NOT NULL,
  amount_stars INT NOT NULL,
  telegram_payment_charge_id VARCHAR(255) UNIQUE,
  provider_payment_charge_id VARCHAR(255),
  status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
  expires_at DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_payments (user_id),
  INDEX idx_payment_status (status),
  INDEX idx_telegram_charge (telegram_payment_charge_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Shop listing payments table for marketplace listing fees
CREATE TABLE IF NOT EXISTS shop_listing_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount_tokens INT NOT NULL,
  price_stars INT NOT NULL,
  listing_fee_stars INT NOT NULL,
  telegram_payment_charge_id VARCHAR(255) UNIQUE,
  provider_payment_charge_id VARCHAR(255),
  status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_listing_payments (user_id),
  INDEX idx_listing_payment_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Shop purchases table for token purchases via Stars
CREATE TABLE IF NOT EXISTS shop_purchases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  listing_id INT NOT NULL,
  amount_stars INT NOT NULL,
  telegram_payment_charge_id VARCHAR(255) UNIQUE,
  provider_payment_charge_id VARCHAR(255),
  status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_purchases (user_id),
  INDEX idx_purchase_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create token listings table for Stars payments
CREATE TABLE IF NOT EXISTS token_listings_stars (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,
  amount INT NOT NULL,
  price_stars INT NOT NULL,
  price_per_token DECIMAL(10, 4) NOT NULL,
  status ENUM('active', 'sold', 'cancelled') DEFAULT 'active',
  buyer_id INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_seller (seller_id),
  INDEX idx_buyer (buyer_id),
  INDEX idx_status (status),
  INDEX idx_created (created_at),
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create transactions table for Stars payments
CREATE TABLE IF NOT EXISTS token_transactions_stars (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,
  buyer_id INT NOT NULL,
  listing_id INT NOT NULL,
  amount INT NOT NULL,
  price_stars INT NOT NULL,
  fee_stars INT NOT NULL DEFAULT 0,
  payment_verified BOOLEAN DEFAULT FALSE,
  payment_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_seller (seller_id),
  INDEX idx_buyer (buyer_id),
  INDEX idx_listing (listing_id),
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  FOREIGN KEY (listing_id) REFERENCES token_listings_stars(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;