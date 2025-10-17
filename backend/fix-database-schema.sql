-- Fix database schema issues for Telegram Mini App
-- controllers/fix-database-schema.sql

USE pizzapenny_telegram;

-- Fix mobile_mining_sessions table schema
ALTER TABLE mobile_mining_sessions 
MODIFY COLUMN tokens_earned DECIMAL(20,8) DEFAULT 0;

-- Add missing columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS username_deadline TIMESTAMP NULL;

-- Ensure proper indexing for performance
ALTER TABLE mobile_mining_sessions 
ADD INDEX IF NOT EXISTS idx_user_session (user_id, end_time);

-- Fix any database connection pool issues by checking current connections
SHOW PROCESSLIST;

-- Show table structure for verification
DESCRIBE mobile_mining_sessions;
DESCRIBE users;