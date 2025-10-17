-- Comprehensive Progressive Task System for PizzaPenny
-- Maximum Level: 49 with progressive task unlocking
-- All tasks in English with diverse categories and increasing complexity

-- First, add required_level column to tasks table if it doesn't exist
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS required_level INT DEFAULT 1;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS task_type VARCHAR(50) DEFAULT 'click';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS target_url VARCHAR(500) DEFAULT NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS social_platform VARCHAR(50) DEFAULT NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reward_tokens INT DEFAULT 0;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reward_experience INT DEFAULT 0;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS difficulty ENUM('Easy', 'Medium', 'Hard', 'Epic', 'Legendary') DEFAULT 'Easy';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeatable BOOLEAN DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requirements JSON DEFAULT NULL;

-- Clear existing tasks to start fresh (safe deletion)
DELETE FROM user_tasks WHERE task_id IN (SELECT id FROM tasks);
DELETE FROM tasks;

-- LEVEL 1-5: ONBOARDING TASKS (Beginner friendly)
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable) VALUES
('Welcome to PizzaPenny!', 'Complete your first login to earn tokens', 'daily', 100, 50, 1, 'Easy', '👋', 'click', false),
('Check Your Balance', 'View your token balance in the wallet', 'daily', 50, 25, 1, 'Easy', '💰', 'click', false),
('Visit Your Profile', 'Explore your profile and stats', 'daily', 75, 35, 1, 'Easy', '👤', 'click', false),
('Explore the Dashboard', 'Navigate through the main dashboard', 'daily', 60, 30, 2, 'Easy', '🏠', 'click', false),
('First Daily Login', 'Login for the first time today', 'daily', 80, 40, 2, 'Easy', '📅', 'daily_login', true);

-- LEVEL 3-8: BASIC SOCIAL ENGAGEMENT
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, target_url, social_platform, repeatable) VALUES
('Follow PizzaPenny on Twitter', 'Join our Twitter community for updates', 'social', 200, 100, 3, 'Easy', '🐦', 'social_follow', 'https://x.com/pizzapenny_com', 'twitter', false),
('Join Telegram Channel', 'Connect with our Telegram community', 'social', 250, 125, 4, 'Easy', '💬', 'social_follow', 'https://t.me/pizzapenny_news', 'telegram', false),
('Follow Instagram Page', 'See our latest posts on Instagram', 'social', 200, 100, 5, 'Easy', '📸', 'social_follow', 'https://instagram.com/pizzapenny', 'instagram', false),
('Subscribe to YouTube', 'Watch our videos and tutorials', 'social', 300, 150, 6, 'Easy', '📹', 'social_follow', 'https://youtube.com/@pizzapenny', 'youtube', false),
('Join Discord Server', 'Chat with the community on Discord', 'social', 350, 175, 7, 'Medium', '🎮', 'social_follow', 'https://discord.gg/pizzapenny', 'discord', false),
('Follow Medium Blog', 'Read our latest articles and updates', 'social', 200, 100, 8, 'Easy', '📝', 'social_follow', 'https://medium.com/@pizzapenny', 'medium', false);

-- LEVEL 5-12: BASIC FARMING AND GAMING
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Start Your First Farm', 'Begin your first farming cycle', 'farming', 150, 75, 5, 'Easy', '🌱', 'start_farming', '{"type": "start_farming", "value": 1}', false),
('Complete 3 Farm Cycles', 'Finish 3 complete farming cycles', 'farming', 400, 200, 7, 'Medium', '🚜', 'complete_cycles', '{"type": "complete_cycles", "value": 3}', false),
('Play Your First Game', 'Try the Pizza catching game', 'game', 100, 50, 6, 'Easy', '🎯', 'play_games', '{"type": "play_games", "value": 1}', false),
('Play 5 Games', 'Play the game 5 times in total', 'game', 300, 150, 8, 'Easy', '🎮', 'play_games', '{"type": "play_games", "value": 5}', false),
('Score 500 Points', 'Achieve a score of 500 in any game', 'game', 250, 125, 9, 'Medium', '🏆', 'game_score', '{"type": "game_score", "value": 500}', false),
('Daily Farmer', 'Complete farming for 3 days in a row', 'farming', 500, 250, 10, 'Medium', '☀️', 'daily_farming', '{"type": "daily_farming", "days": 3}', true),
('Morning Farmer', 'Start farming before 9 AM', 'farming', 200, 100, 11, 'Medium', '🌅', 'early_farming', '{"type": "early_farming", "hour": 9}', true),
('Game Enthusiast', 'Play 10 games in one day', 'game', 600, 300, 12, 'Medium', '🔥', 'play_games_daily', '{"type": "play_games_daily", "value": 10}', true);

-- LEVEL 10-18: REFERRALS AND SOCIAL EXPANSION
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Invite Your First Friend', 'Bring a friend to PizzaPenny', 'referral', 500, 250, 10, 'Easy', '👥', 'invite_friends', '{"type": "invite_friends", "value": 1}', false),
('Social Media Master', 'Follow us on 3 different platforms', 'social', 800, 400, 12, 'Medium', '🌟', 'social_complete', '{"type": "social_complete", "platforms": 3}', false),
('Invite 3 Friends', 'Expand your network by inviting 3 friends', 'referral', 1200, 600, 14, 'Medium', '🫂', 'invite_friends', '{"type": "invite_friends", "value": 3}', false),
('Active Referral Week', 'Have 2 active referrals this week', 'referral', 800, 400, 15, 'Medium', '⚡', 'active_referrals', '{"type": "active_referrals", "value": 2, "period": "week"}', true),
('Share on Twitter', 'Share a post about PizzaPenny', 'social', 300, 150, 13, 'Easy', '🔄', 'social_share', '{"type": "social_share", "platform": "twitter"}', true),
('Community Champion', 'Be active on all social platforms', 'social', 1500, 750, 16, 'Hard', '👑', 'social_complete', '{"type": "social_complete", "platforms": 5}', false),
('Referral Specialist', 'Invite 5 friends to join', 'referral', 2000, 1000, 17, 'Hard', '🎯', 'invite_friends', '{"type": "invite_friends", "value": 5}', false),
('Weekly Social Warrior', 'Post about PizzaPenny weekly for a month', 'social', 1000, 500, 18, 'Hard', '📢', 'weekly_social', '{"type": "weekly_social", "weeks": 4}', true);

-- LEVEL 15-25: GAMING MASTERY AND ADVANCED FARMING
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Score 1000 Points', 'Achieve a high score of 1000 points', 'game', 500, 250, 15, 'Medium', '🎪', 'game_score', '{"type": "game_score", "value": 1000}', false),
('Complete 10 Farm Cycles', 'Master farming with 10 complete cycles', 'farming', 1000, 500, 16, 'Medium', '🌾', 'complete_cycles', '{"type": "complete_cycles", "value": 10}', false),
('Score 2500 Points', 'Reach the impressive 2500 point milestone', 'game', 1000, 500, 18, 'Hard', '🏅', 'game_score', '{"type": "game_score", "value": 2500}', false),
('Win Streak Master', 'Win 3 games in a row', 'game', 800, 400, 19, 'Hard', '🔥', 'win_streak', '{"type": "win_streak", "value": 3}', false),
('Farming Dedication', 'Farm every day for a week', 'farming', 1200, 600, 20, 'Hard', '💪', 'daily_farming', '{"type": "daily_farming", "days": 7}', true),
('Gaming Marathon', 'Play 25 games in one day', 'game', 1500, 750, 21, 'Hard', '🏃', 'play_games_daily', '{"type": "play_games_daily", "value": 25}', true),
('Score 5000 Points', 'Achieve the elite 5000 point score', 'game', 2000, 1000, 22, 'Epic', '💎', 'game_score', '{"type": "game_score", "value": 5000}', false),
('Farming Expert', 'Complete 25 farming cycles', 'farming', 2500, 1250, 23, 'Epic', '🏆', 'complete_cycles', '{"type": "complete_cycles", "value": 25}', false),
('Perfect Week Gamer', 'Play games every day for a week', 'game', 1800, 900, 24, 'Hard', '📅', 'daily_gaming', '{"type": "daily_gaming", "days": 7}', true),
('Early Bird Champion', 'Start farming before 7 AM for 5 days', 'farming', 1000, 500, 25, 'Hard', '🐦', 'early_farming_streak', '{"type": "early_farming_streak", "hour": 7, "days": 5}', true);

-- LEVEL 20-30: STAKING AND FINANCIAL MASTERY
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('First Stake', 'Make your first staking investment', 'staking', 300, 150, 20, 'Easy', '🔒', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 100}', false),
('Stake 500 PZPNY', 'Stake at least 500 tokens', 'staking', 600, 300, 22, 'Medium', '💰', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 500}', false),
('Connect TON Wallet', 'Link your TON wallet for premium features', 'daily', 800, 400, 21, 'Medium', '👛', 'connect_wallet', '{"type": "connect_wallet"}', false),
('Stake 1000 PZPNY', 'Make a significant stake of 1000 tokens', 'staking', 1200, 600, 24, 'Medium', '🛡️', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 1000}', false),
('Short Term Staker', 'Stake for 3 months', 'staking', 1500, 750, 25, 'Medium', '⏰', 'stake_duration', '{"type": "stake_duration", "months": 3}', false),
('Stake 2500 PZPNY', 'Invest 2500 tokens in staking', 'staking', 2500, 1250, 26, 'Hard', '💎', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 2500}', false),
('Medium Term Investor', 'Stake for 6 months', 'staking', 3000, 1500, 27, 'Hard', '📈', 'stake_duration', '{"type": "stake_duration", "months": 6}', false),
('High Roller', 'Stake 5000 PZPNY at once', 'staking', 5000, 2500, 28, 'Epic', '👑', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 5000}', false),
('Long Term Believer', 'Stake for a full year', 'staking', 5000, 2500, 29, 'Epic', '🏛️', 'stake_duration', '{"type": "stake_duration", "months": 12}', false),
('Whale Staker', 'Stake 10000 PZPNY', 'staking', 10000, 5000, 30, 'Legendary', '🐋', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 10000}', false);

-- LEVEL 25-35: PREMIUM FEATURES AND ADVANCED CHALLENGES
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Become Premium', 'Upgrade to Premium membership', 'daily', 1000, 500, 25, 'Medium', '⭐', 'become_premium', '{"type": "become_premium"}', false),
('Speed Runner', 'Complete 5 tasks in under 1 hour', 'daily', 1500, 750, 26, 'Hard', '⚡', 'speed_complete', '{"type": "speed_complete", "tasks": 5, "time_limit": 3600}', false),
('Transaction Master', 'Complete 5 token transactions', 'daily', 1200, 600, 27, 'Medium', '💳', 'make_transactions', '{"type": "make_transactions", "value": 5}', false),
('Level 20 Achievement', 'Reach level 20', 'daily', 2000, 1000, 28, 'Hard', '🎖️', 'reach_level', '{"type": "reach_level", "value": 20}', false),
('Gaming Legend', 'Score 10000 points in any game', 'game', 5000, 2500, 30, 'Epic', '👑', 'game_score', '{"type": "game_score", "value": 10000}', false),
('Farming Master', 'Complete 50 farming cycles', 'farming', 5000, 2500, 31, 'Epic', '🌟', 'complete_cycles', '{"type": "complete_cycles", "value": 50}', false),
('Referral Master', 'Invite 10 friends successfully', 'referral', 5000, 2500, 32, 'Epic', '🎯', 'invite_friends', '{"type": "invite_friends", "value": 10}', false),
('Monthly Dedication', 'Login every day for 30 days', 'daily', 3000, 1500, 33, 'Epic', '🗓️', 'login_streak', '{"type": "login_streak", "value": 30}', false),
('Task Completionist', 'Complete 30 different tasks', 'daily', 3000, 1500, 34, 'Epic', '✅', 'complete_tasks', '{"type": "complete_tasks", "value": 30}', false),
('Community Leader', 'Help 5 friends complete their first task', 'referral', 2500, 1250, 35, 'Hard', '🤝', 'help_friends', '{"type": "help_friends", "value": 5}', false);

-- LEVEL 30-40: ELITE CHALLENGES
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Gaming Prodigy', 'Score 15000 points', 'game', 7500, 3750, 36, 'Epic', '🏆', 'game_score', '{"type": "game_score", "value": 15000}', false),
('Staking Whale', 'Stake 25000 PZPNY', 'staking', 15000, 7500, 37, 'Legendary', '🐋', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 25000}', false),
('Win Streak Legend', 'Win 10 games in a row', 'game', 5000, 2500, 38, 'Epic', '🔥', 'win_streak', '{"type": "win_streak", "value": 10}', false),
('Level 30 Master', 'Reach the prestigious level 30', 'daily', 5000, 2500, 39, 'Epic', '🌟', 'reach_level', '{"type": "reach_level", "value": 30}', false),
('Ultimate Farmer', 'Complete 100 farming cycles', 'farming', 10000, 5000, 40, 'Legendary', '🏅', 'complete_cycles', '{"type": "complete_cycles", "value": 100}', false),
('Transaction Guru', 'Complete 25 transactions', 'daily', 5000, 2500, 36, 'Hard', '💰', 'make_transactions', '{"type": "make_transactions", "value": 25}', false),
('Social Media Influencer', 'Get 50 people to follow PizzaPenny through your referrals', 'social', 10000, 5000, 38, 'Legendary', '📱', 'social_influence', '{"type": "social_influence", "referrals": 50}', false),
('Gaming Marathon Pro', 'Play 100 games in one day', 'game', 7500, 3750, 39, 'Epic', '🏃', 'play_games_daily', '{"type": "play_games_daily", "value": 100}', true),
('Diamond Hands', 'Keep tokens staked for 18 months', 'staking', 15000, 7500, 40, 'Legendary', '💎', 'stake_duration', '{"type": "stake_duration", "months": 18}', false);

-- LEVEL 35-45: LEGENDARY ACHIEVEMENTS
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Gaming God', 'Score 25000 points', 'game', 15000, 7500, 41, 'Legendary', '⚡', 'game_score', '{"type": "game_score", "value": 25000}', false),
('Referral Empire', 'Invite 25 friends', 'referral', 15000, 7500, 42, 'Legendary', '👑', 'invite_friends', '{"type": "invite_friends", "value": 25}', false),
('Level 40 Elite', 'Reach the elite level 40', 'daily', 10000, 5000, 43, 'Epic', '🏆', 'reach_level', '{"type": "reach_level", "value": 40}', false),
('Staking Emperor', 'Stake 50000 PZPNY', 'staking', 25000, 12500, 44, 'Legendary', '👑', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 50000}', false),
('Ultimate Dedication', 'Login every day for 100 days', 'daily', 15000, 7500, 45, 'Legendary', '💯', 'login_streak', '{"type": "login_streak", "value": 100}', false),
('Task Master Supreme', 'Complete 75 different tasks', 'daily', 12000, 6000, 42, 'Legendary', '🎯', 'complete_tasks', '{"type": "complete_tasks", "value": 75}', false),
('Win Streak Immortal', 'Win 25 games in a row', 'game', 12000, 6000, 44, 'Legendary', '🔥', 'win_streak', '{"type": "win_streak", "value": 25}', false),
('Community Builder', 'Help 25 friends complete tasks', 'referral', 10000, 5000, 43, 'Legendary', '🏗️', 'help_friends', '{"type": "help_friends", "value": 25}', false);

-- LEVEL 45-49: ULTIMATE ELITE CHALLENGES
INSERT INTO tasks (title, description, category, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, requirements, repeatable) VALUES
('Transcendent Gamer', 'Score 50000 points', 'game', 25000, 12500, 46, 'Legendary', '🌟', 'game_score', '{"type": "game_score", "value": 50000}', false),
('Staking Deity', 'Stake 100000 PZPNY', 'staking', 50000, 25000, 47, 'Legendary', '⚡', 'stake_tokens', '{"type": "stake_tokens", "min_amount": 100000}', false),
('Referral Legend', 'Invite 50 friends', 'referral', 30000, 15000, 48, 'Legendary', '🌠', 'invite_friends', '{"type": "invite_friends", "value": 50}', false),
('Level 45 Transcendent', 'Reach the transcendent level 45', 'daily', 20000, 10000, 49, 'Legendary', '🌟', 'reach_level', '{"type": "reach_level", "value": 45}', false),
('Immortal Farmer', 'Complete 200 farming cycles', 'farming', 25000, 12500, 47, 'Legendary', '🌠', 'complete_cycles', '{"type": "complete_cycles", "value": 200}', false),
('Perfect Year', 'Login every day for 365 days', 'daily', 50000, 25000, 48, 'Legendary', '🏆', 'login_streak', '{"type": "login_streak", "value": 365}', false),
('Task Perfectionist', 'Complete 100 different tasks', 'daily', 30000, 15000, 49, 'Legendary', '💯', 'complete_tasks', '{"type": "complete_tasks", "value": 100}', false),
('PizzaPenny Champion', 'Master all categories - Ultimate achievement', 'daily', 100000, 50000, 49, 'Legendary', '👑', 'ultimate_master', '{"type": "ultimate_master", "requirements": "all_categories"}', false);

-- Update tasks that didn't have token/XP rewards set properly
UPDATE tasks SET reward = reward_tokens WHERE reward = 0 OR reward IS NULL;
UPDATE tasks SET xp_reward = reward_experience WHERE xp_reward IS NULL OR xp_reward = 0;

-- Set is_active to true for all tasks
UPDATE tasks SET is_active = 1;