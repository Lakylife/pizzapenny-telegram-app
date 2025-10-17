-- Create table to track claimed referral rewards
CREATE TABLE IF NOT EXISTS referral_reward_claims (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount BIGINT NOT NULL,
  claim_date DATE NOT NULL,
  is_full_claim BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_claim_date (claim_date),
  UNIQUE INDEX unique_user_daily_claim (user_id, claim_date)
);

-- Add column to user_stats table to track last reward claim date
ALTER TABLE user_stats 
ADD COLUMN last_referral_claim_date DATE DEFAULT NULL,
ADD INDEX idx_last_referral_claim_date (last_referral_claim_date);