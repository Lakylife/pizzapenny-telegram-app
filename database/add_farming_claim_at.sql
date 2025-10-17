-- Add claimed_at column to farming_sessions table
ALTER TABLE farming_sessions ADD COLUMN claimed_at DATETIME DEFAULT NULL;

-- Update existing claimed records to have a claimed_at timestamp
UPDATE farming_sessions SET claimed_at = end_time WHERE claimed = 1 AND claimed_at IS NULL;