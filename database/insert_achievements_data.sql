-- Insert achievement data if not already exists
INSERT IGNORE INTO achievements (name, description, requirement_type, requirement_value, reward_tokens, reward_xp, tier)
VALUES 
-- Bronze Tier (Easy)
('First Steps', 'Complete your first task', 'tasks_completed', 1, 100, 10, 'bronze'),
('Social Butterfly', 'Connect with all social platforms', 'social_tasks', 3, 200, 20, 'bronze'),
('Early Bird', 'Complete 7 daily check-ins', 'daily_logins', 7, 300, 30, 'bronze'),
('Novice Farmer', 'Farm for 24 hours total', 'farming_hours', 24, 500, 50, 'bronze'),
('First Referral', 'Invite your first friend', 'referrals', 1, 250, 25, 'bronze'),

-- Silver Tier (Medium)
('Task Master', 'Complete 50 tasks', 'tasks_completed', 50, 1000, 100, 'silver'),
('Game Enthusiast', 'Win 25 games', 'games_won', 25, 750, 75, 'silver'),
('Staking Beginner', 'Stake 10,000 tokens', 'tokens_staked', 10000, 1500, 150, 'silver'),
('Social Network', 'Invite 10 friends', 'referrals', 10, 2000, 200, 'silver'),
('Level 10', 'Reach level 10', 'level', 10, 1000, 100, 'silver'),

-- Gold Tier (Hard)
('Game Master', 'Win 100 games', 'games_won', 100, 3000, 300, 'gold'),
('Farming Expert', 'Farm for 100 hours total', 'farming_hours', 100, 2500, 250, 'gold'),
('Staking Pro', 'Stake 100,000 tokens', 'tokens_staked', 100000, 5000, 500, 'gold'),
('Community Leader', 'Invite 25 friends', 'referrals', 25, 4000, 400, 'gold'),
('Level 25', 'Reach level 25', 'level', 25, 3500, 350, 'gold'),

-- Platinum Tier (Epic)
('Token Millionaire', 'Accumulate 1,000,000 tokens', 'tokens', 1000000, 10000, 1000, 'platinum'),
('Level Legend', 'Reach level 50', 'level', 50, 7500, 750, 'platinum'),
('Ultimate Gamer', 'Win 500 games', 'games_won', 500, 8000, 800, 'platinum'),
('Farming Tycoon', 'Farm for 500 hours total', 'farming_hours', 500, 6000, 600, 'platinum'),
('Premium Elite', 'Become a premium member', 'is_premium', 1, 5000, 500, 'platinum');

-- Presale Achievements
INSERT IGNORE INTO achievements (name, description, requirement_type, requirement_value, reward_tokens, reward_xp, tier)
VALUES 
('Early Investor', 'Participate in the presale', 'presale_participation', 1, 2000, 200, 'silver'),
('Presale Whale', 'Invest 10 TON in presale', 'presale_amount', 10, 10000, 1000, 'platinum'),
('Diamond Hands', 'Hold tokens for 30 days', 'holding_days', 30, 5000, 500, 'gold');