-- Add missing columns to farming_sessions table
ALTER TABLE farming_sessions 
ADD COLUMN claimed BOOLEAN DEFAULT FALSE AFTER is_active,
ADD COLUMN claimed_at TIMESTAMP DEFAULT NULL AFTER claimed;