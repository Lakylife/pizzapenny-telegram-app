-- Add extensive achievements system to pizzapenny
-- Insert more varied and engaging achievements

INSERT IGNORE INTO achievements (name, description, icon, reward_tokens, tier, requirement_type, requirement_value) VALUES 

-- Basic Achievements (Bronze Tier)
('First Click', 'Complete your first interaction in the app', '👆', 50, 'bronze', 'login', 1),
('Welcome Aboard', 'Create your account and get started', '🎉', 100, 'bronze', 'registration', 1),
('First Steps', 'Complete your first task', '👶', 100, 'bronze', 'tasks_completed', 1),
('Pizza Newbie', 'Play your first pizza game', '🍕', 150, 'bronze', 'games_played', 1),
('Social Starter', 'Invite your first friend', '👥', 200, 'bronze', 'referrals', 1),
('Token Collector', 'Collect your first 1,000 tokens', '🪙', 100, 'bronze', 'tokens', 1000),

-- Intermediate Achievements (Silver Tier)
('Task Expert', 'Complete 10 tasks', '📋', 500, 'silver', 'tasks_completed', 10),
('Pizza Enthusiast', 'Win 5 pizza games', '🍕', 750, 'silver', 'games_won', 5),
('Social Butterfly', 'Invite 5 friends to join', '🦋', 1000, 'silver', 'referrals', 5),
('Token Hoarder', 'Accumulate 10,000 tokens', '💰', 1000, 'silver', 'tokens', 10000),
('Farming Starter', 'Complete 5 farming sessions', '🌱', 600, 'silver', 'farming_sessions', 5),
('Level Up', 'Reach level 5', '⭐', 800, 'silver', 'level', 5),
('Daily Player', 'Play for 3 consecutive days', '📅', 500, 'silver', 'daily_streak', 3),

-- Advanced Achievements (Gold Tier)
('Task Master', 'Complete 50 tasks', '🏆', 2500, 'gold', 'tasks_completed', 50),
('Pizza Champion', 'Win 25 pizza games', '🏅', 3000, 'gold', 'games_won', 25),
('Network Builder', 'Invite 25 friends', '🌐', 5000, 'gold', 'referrals', 25),
('Token Millionaire', 'Accumulate 100,000 tokens', '💸', 10000, 'gold', 'tokens', 100000),
('Farming Expert', 'Complete 50 farming sessions', '🌾', 4000, 'gold', 'farming_sessions', 50),
('Level Champion', 'Reach level 15', '🌟', 5000, 'gold', 'level', 15),
('Consistent Player', 'Play for 7 consecutive days', '🔥', 3000, 'gold', 'daily_streak', 7),
('Staking Beginner', 'Stake tokens for the first time', '💎', 2000, 'gold', 'staking_sessions', 1),

-- Elite Achievements (Platinum Tier)
('Task Legend', 'Complete 100 tasks', '👑', 10000, 'platinum', 'tasks_completed', 100),
('Pizza Master', 'Win 100 pizza games', '🍕', 15000, 'platinum', 'games_won', 100),
('Community Leader', 'Invite 100 friends', '👥', 25000, 'platinum', 'referrals', 100),
('Token Tycoon', 'Accumulate 1,000,000 tokens', '🤑', 50000, 'platinum', 'tokens', 1000000),
('Farming Legend', 'Complete 200 farming sessions', '🚜', 20000, 'platinum', 'farming_sessions', 200),
('Level Master', 'Reach level 30', '✨', 25000, 'platinum', 'level', 30),
('Dedication King', 'Play for 30 consecutive days', '🎯', 15000, 'platinum', 'daily_streak', 30),
('Staking Pro', 'Complete 10 staking periods', '💰', 12000, 'platinum', 'staking_sessions', 10),

-- Special Achievements
('Early Adopter', 'Join during the first month', '🌱', 5000, 'special', 'early_user', 1),
('Premium Member', 'Upgrade to Premium status', '⭐', 10000, 'special', 'is_premium', 1),
('Speed Runner', 'Complete 10 tasks in one day', '⚡', 2000, 'special', 'daily_tasks', 10),
('Pizza Perfectionist', 'Get a perfect score in pizza game', '🎯', 3000, 'special', 'perfect_game', 1),
('Lucky Winner', 'Win 5 games in a row', '🍀', 2500, 'special', 'win_streak', 5),
('Night Owl', 'Play between midnight and 6 AM', '🦉', 1000, 'special', 'night_play', 1),
('Weekend Warrior', 'Play during weekend', '⚔️', 800, 'special', 'weekend_play', 1),

-- Seasonal Achievements
('Christmas Spirit', 'Play during Christmas season', '🎄', 2000, 'seasonal', 'christmas_play', 1),
('New Year Celebration', 'Play during New Year', '🎊', 2000, 'seasonal', 'newyear_play', 1),
('Halloween Hunter', 'Play during Halloween', '🎃', 1500, 'seasonal', 'halloween_play', 1),

-- Milestone Achievements
('First Week', 'Play for 7 days total', '📆', 1000, 'milestone', 'total_days', 7),
('First Month', 'Play for 30 days total', '🗓️', 5000, 'milestone', 'total_days', 30),
('Veteran Player', 'Play for 100 days total', '🛡️', 25000, 'milestone', 'total_days', 100),
('Token Veteran', 'Earn 500,000 tokens lifetime', '💎', 30000, 'milestone', 'lifetime_tokens', 500000),
('Achievement Hunter', 'Unlock 10 achievements', '🏹', 3000, 'milestone', 'achievements_count', 10),
('Achievement Master', 'Unlock 25 achievements', '🎖️', 10000, 'milestone', 'achievements_count', 25),
('Achievement Legend', 'Unlock 50 achievements', '🏆', 50000, 'milestone', 'achievements_count', 50);

-- Update any existing achievements to avoid conflicts
UPDATE achievements SET tier = 'bronze' WHERE tier IS NULL OR tier = '';
UPDATE achievements SET reward_tokens = 100 WHERE reward_tokens IS NULL OR reward_tokens = 0;