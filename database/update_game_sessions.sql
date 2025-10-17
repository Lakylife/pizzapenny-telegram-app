-- Add created_at column to game_sessions
ALTER TABLE game_sessions
ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Make completed_at nullable and remove default
ALTER TABLE game_sessions
MODIFY completed_at TIMESTAMP NULL;

-- Add presale_premium column to users table if not exists
ALTER TABLE users
ADD COLUMN IF NOT EXISTS is_presale_premium BOOLEAN DEFAULT FALSE;