-- Remove the unique constraint that prevents multiple claims in the same day
ALTER TABLE referral_reward_claims 
DROP INDEX unique_user_daily_claim;

-- Add a regular index instead to maintain query performance
ALTER TABLE referral_reward_claims
ADD INDEX idx_user_daily_claim (user_id, claim_date);