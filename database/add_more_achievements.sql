-- Add more achievements to the system
INSERT INTO achievements (name, description, icon, reward, category, requirements, max_progress, is_special, is_premium_only) VALUES 
-- Farming achievements
('Early Riser', 'Start farming 10 times', '🌅', 100, 'farming', '{"farming_starts": 10}', 10, 0, 0),
('Farming Master', 'Collect 50,000 tokens from farming', '🌾', 500, 'farming', '{"farming_collected": 50000}', 50000, 0, 0),
('Farming Legend', 'Farm for 100 hours total', '👨‍🌾', 1000, 'farming', '{"farming_hours": 100}', 100, 1, 0),

-- Referral achievements
('Social Butterfly', 'Invite 5 friends', '🦋', 250, 'referral', '{"referrals": 5}', 5, 0, 0),
('Network Builder', 'Invite 25 friends', '🌐', 1000, 'referral', '{"referrals": 25}', 25, 0, 0),
('Influencer', 'Invite 100 friends', '📢', 5000, 'referral', '{"referrals": 100}', 100, 1, 0),
('Community Leader', 'Have 50 active referrals', '👑', 10000, 'referral', '{"active_referrals": 50}', 50, 1, 1),

-- Staking achievements
('First Stake', 'Stake tokens for the first time', '🏦', 200, 'staking', '{"stakes": 1}', 1, 0, 0),
('Diamond Hands', 'Stake 100,000 tokens', '💎', 1000, 'staking', '{"staked_amount": 100000}', 100000, 0, 0),
('Staking Whale', 'Stake 1,000,000 tokens', '🐋', 10000, 'staking', '{"staked_amount": 1000000}', 1000000, 1, 0),
('Long Term Holder', 'Complete a 12-month stake', '🔒', 5000, 'staking', '{"completed_12m_stake": 1}', 1, 1, 0),

-- Trading achievements
('First Trade', 'Complete your first trade', '💱', 150, 'trading', '{"trades": 1}', 1, 0, 0),
('Market Maker', 'Create 10 listings', '📊', 500, 'trading', '{"listings": 10}', 10, 0, 0),
('Trader Pro', 'Complete 50 trades', '📈', 2000, 'trading', '{"trades": 50}', 50, 0, 0),
('Market Whale', 'Trade 1,000,000 tokens volume', '🐳', 10000, 'trading', '{"trading_volume": 1000000}', 1000000, 1, 1),

-- Premium achievements
('Premium Member', 'Upgrade to Premium', '✨', 1000, 'premium', '{"is_premium": 1}', 1, 1, 1),
('Premium Farmer', 'Farm 100,000 tokens with premium bonus', '🌟', 2000, 'premium', '{"premium_farming": 100000}', 100000, 1, 1),
('Premium Staker', 'Stake with premium APY', '💫', 1500, 'premium', '{"premium_stakes": 1}', 1, 0, 1),

-- Level achievements
('Level 10', 'Reach level 10', '🎖️', 500, 'level', '{"level": 10}', 10, 0, 0),
('Level 25', 'Reach level 25', '🏅', 1500, 'level', '{"level": 25}', 25, 0, 0),
('Level 50', 'Reach level 50', '🥇', 5000, 'level', '{"level": 50}', 50, 1, 0),
('Level 100', 'Reach level 100', '🏆', 20000, 'level', '{"level": 100}', 100, 1, 0),

-- Wealth achievements
('First 10K', 'Accumulate 10,000 tokens', '💰', 200, 'wealth', '{"tokens": 10000}', 10000, 0, 0),
('Millionaire', 'Accumulate 1,000,000 tokens', '💸', 5000, 'wealth', '{"tokens": 1000000}', 1000000, 1, 0),
('Token Tycoon', 'Accumulate 10,000,000 tokens', '🤑', 50000, 'wealth', '{"tokens": 10000000}', 10000000, 1, 0),

-- Special achievements
('Early Adopter', 'Join in the first month', '🌱', 1000, 'special', '{"early_join": 1}', 1, 1, 0),
('Daily Warrior', 'Log in 30 days in a row', '⚔️', 3000, 'special', '{"daily_streak": 30}', 30, 1, 0),
('Presale Participant', 'Participate in presale', '🚀', 5000, 'special', '{"presale_purchase": 1}', 1, 1, 0),
('Pizza Master', 'Complete all basic achievements', '🍕', 25000, 'special', '{"all_basic": 1}', 1, 1, 0);

-- Update existing achievements to have proper categories and requirements
UPDATE achievements SET 
  category = 'tasks',
  requirements = '{"tasks_completed": 1}',
  max_progress = 1
WHERE name = 'First Steps';

UPDATE achievements SET 
  category = 'tasks',
  requirements = '{"tasks_completed": 10}',
  max_progress = 10  
WHERE name = 'Task Master';

UPDATE achievements SET 
  category = 'tasks',
  requirements = '{"tasks_completed": 50}',
  max_progress = 50
WHERE name = 'Task Legend';