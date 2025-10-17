-- Add missing columns to achievements table
ALTER TABLE achievements 
ADD COLUMN IF NOT EXISTS tier ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
ADD COLUMN IF NOT EXISTS reward_tokens INT DEFAULT 0;

-- Update tier based on requirement values
UPDATE achievements SET tier = 'bronze' WHERE requirement_value <= 5;
UPDATE achievements SET tier = 'silver' WHERE requirement_value > 5 AND requirement_value <= 25;
UPDATE achievements SET tier = 'gold' WHERE requirement_value > 25 AND requirement_value <= 100;
UPDATE achievements SET tier = 'platinum' WHERE requirement_value > 100;

-- Set reward tokens based on tier
UPDATE achievements SET reward_tokens = 100 WHERE tier = 'bronze';
UPDATE achievements SET reward_tokens = 250 WHERE tier = 'silver';
UPDATE achievements SET reward_tokens = 500 WHERE tier = 'gold';
UPDATE achievements SET reward_tokens = 1000 WHERE tier = 'platinum';

-- Also add total_referrals to user_stats if missing
ALTER TABLE user_stats 
ADD COLUMN IF NOT EXISTS total_referrals INT DEFAULT 0;