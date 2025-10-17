-- Add claimed_at column to farming_sessions table if it doesn't exist
ALTER TABLE farming_sessions ADD COLUMN IF NOT EXISTS claimed_at DATETIME DEFAULT NULL COMMENT 'When the farming rewards were claimed';

-- Add index for better performance when querying by user and claim status
CREATE INDEX IF NOT EXISTS idx_user_claim ON farming_sessions(user_id, claimed, claimed_at);