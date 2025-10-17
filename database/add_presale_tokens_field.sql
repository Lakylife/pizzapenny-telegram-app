-- Add presale_tokens field to users table
ALTER TABLE users
ADD COLUMN presale_tokens BIGINT DEFAULT 0 AFTER tokens;