-- IMMEDIATE FIX FOR REFERRAL REWARDS
-- This script completely removes all restrictions on claiming referral rewards multiple times

-- 1. Remove the unique constraint from referral_reward_claims table
-- This ensures multiple claims per day are allowed
ALTER TABLE referral_reward_claims 
DROP INDEX IF EXISTS unique_user_daily_claim;

-- 2. Add a regular index for query performance
ALTER TABLE referral_reward_claims
ADD INDEX IF NOT EXISTS idx_user_daily_claim (user_id, claim_date);

-- 3. Reset last_referral_claim_date in user_stats
-- This ensures users can claim again even if they've claimed today
UPDATE user_stats
SET last_referral_claim_date = NULL
WHERE last_referral_claim_date IS NOT NULL;

-- 4. Clear notifications about claiming limitations
-- This prevents confusion from old notifications
DELETE FROM notifications
WHERE message LIKE '%already claimed referral rewards%'
   OR message LIKE '%can only claim once%';

-- 5. Reset is_full_claim status on historical claims
-- This allows users to claim historical rewards again if they exist
UPDATE referral_reward_claims
SET is_full_claim = FALSE
WHERE is_full_claim = TRUE;