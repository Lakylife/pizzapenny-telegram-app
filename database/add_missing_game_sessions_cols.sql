-- Add created_at column to game_sessions if it doesn't exist
ALTER TABLE game_sessions 
ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;