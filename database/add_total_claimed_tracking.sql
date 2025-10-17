-- Add field to track total amount claimed from each user's referrals
-- This will show cumulative earnings from each referral over time
ALTER TABLE user_stats 
ADD COLUMN total_claimed_from_referral BIGINT DEFAULT 0 AFTER daily_tokens_earned,
ADD INDEX idx_total_claimed_from_referral (total_claimed_from_referral);

-- Update existing records to have default value
UPDATE user_stats SET total_claimed_from_referral = 0 WHERE total_claimed_from_referral IS NULL;