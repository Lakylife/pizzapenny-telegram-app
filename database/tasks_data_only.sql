-- Clear existing tasks
DELETE FROM user_tasks;
DELETE FROM tasks;

-- LEVEL 1-5: ONBOARDING TASKS (Beginner friendly)
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Welcome to PizzaPenny!', 'Complete your first login to earn tokens', 'daily', 100, 100, 50, 1, 'Easy', '👋', 'click', false, 1),
('Check Your Balance', 'View your token balance in the wallet', 'daily', 50, 50, 25, 1, 'Easy', '💰', 'click', false, 1),
('Visit Your Profile', 'Explore your profile and stats', 'daily', 75, 75, 35, 1, 'Easy', '👤', 'click', false, 1),
('Explore the Dashboard', 'Navigate through the main dashboard', 'daily', 60, 60, 30, 2, 'Easy', '🏠', 'click', false, 1),
('First Daily Login', 'Login for the first time today', 'daily', 80, 80, 40, 2, 'Easy', '📅', 'daily_login', true, 1);

-- LEVEL 3-8: BASIC SOCIAL ENGAGEMENT
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, target_url, social_platform, repeatable, requirement_value) VALUES
('Follow PizzaPenny on Twitter', 'Join our Twitter community for updates', 'social', 200, 200, 100, 3, 'Easy', '🐦', 'social_follow', 'https://x.com/pizzapenny_com', 'twitter', false, 1),
('Join Telegram Channel', 'Connect with our Telegram community', 'social', 250, 250, 125, 4, 'Easy', '💬', 'social_follow', 'https://t.me/pizzapenny_news', 'telegram', false, 1),
('Follow Instagram Page', 'See our latest posts on Instagram', 'social', 200, 200, 100, 5, 'Easy', '📸', 'social_follow', 'https://instagram.com/pizzapenny', 'instagram', false, 1),
('Subscribe to YouTube', 'Watch our videos and tutorials', 'social', 300, 300, 150, 6, 'Easy', '📹', 'social_follow', 'https://youtube.com/@pizzapenny', 'youtube', false, 1),
('Join Discord Server', 'Chat with the community on Discord', 'social', 350, 350, 175, 7, 'Medium', '🎮', 'social_follow', 'https://discord.gg/pizzapenny', 'discord', false, 1),
('Follow Medium Blog', 'Read our latest articles and updates', 'social', 200, 200, 100, 8, 'Easy', '📝', 'social_follow', 'https://medium.com/@pizzapenny', 'medium', false, 1);

-- LEVEL 5-12: BASIC FARMING AND GAMING
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Start Your First Farm', 'Begin your first farming cycle', 'farming', 150, 150, 75, 5, 'Easy', '🌱', 'start_farming', false, 1),
('Complete 3 Farm Cycles', 'Finish 3 complete farming cycles', 'farming', 400, 400, 200, 7, 'Medium', '🚜', 'complete_cycles', false, 3),
('Play Your First Game', 'Try the Pizza catching game', 'game', 100, 100, 50, 6, 'Easy', '🎯', 'play_games', false, 1),
('Play 5 Games', 'Play the game 5 times in total', 'game', 300, 300, 150, 8, 'Easy', '🎮', 'play_games', false, 5),
('Score 500 Points', 'Achieve a score of 500 in any game', 'game', 250, 250, 125, 9, 'Medium', '🏆', 'game_score', false, 500),
('Daily Farmer', 'Complete farming for 3 days in a row', 'farming', 500, 500, 250, 10, 'Medium', '☀️', 'daily_farming', true, 3),
('Morning Farmer', 'Start farming before 9 AM', 'farming', 200, 200, 100, 11, 'Medium', '🌅', 'early_farming', true, 9),
('Game Enthusiast', 'Play 10 games in one day', 'game', 600, 600, 300, 12, 'Medium', '🔥', 'play_games_daily', true, 10);

-- LEVEL 10-18: REFERRALS AND SOCIAL EXPANSION  
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Invite Your First Friend', 'Bring a friend to PizzaPenny', 'referral', 500, 500, 250, 10, 'Easy', '👥', 'invite_friends', false, 1),
('Social Media Master', 'Follow us on 3 different platforms', 'social', 800, 800, 400, 12, 'Medium', '🌟', 'social_complete', false, 3),
('Invite 3 Friends', 'Expand your network by inviting 3 friends', 'referral', 1200, 1200, 600, 14, 'Medium', '🫂', 'invite_friends', false, 3),
('Active Referral Week', 'Have 2 active referrals this week', 'referral', 800, 800, 400, 15, 'Medium', '⚡', 'active_referrals', true, 2),
('Share on Twitter', 'Share a post about PizzaPenny', 'social', 300, 300, 150, 13, 'Easy', '🔄', 'social_share', true, 1),
('Community Champion', 'Be active on all social platforms', 'social', 1500, 1500, 750, 16, 'Hard', '👑', 'social_complete', false, 5),
('Referral Specialist', 'Invite 5 friends to join', 'referral', 2000, 2000, 1000, 17, 'Hard', '🎯', 'invite_friends', false, 5),
('Weekly Social Warrior', 'Post about PizzaPenny weekly for a month', 'social', 1000, 1000, 500, 18, 'Hard', '📢', 'weekly_social', true, 4);

-- LEVEL 15-25: GAMING MASTERY AND ADVANCED FARMING
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Score 1000 Points', 'Achieve a high score of 1000 points', 'game', 500, 500, 250, 15, 'Medium', '🎪', 'game_score', false, 1000),
('Complete 10 Farm Cycles', 'Master farming with 10 complete cycles', 'farming', 1000, 1000, 500, 16, 'Medium', '🌾', 'complete_cycles', false, 10),
('Score 2500 Points', 'Reach the impressive 2500 point milestone', 'game', 1000, 1000, 500, 18, 'Hard', '🏅', 'game_score', false, 2500),
('Win Streak Master', 'Win 3 games in a row', 'game', 800, 800, 400, 19, 'Hard', '🔥', 'win_streak', false, 3),
('Farming Dedication', 'Farm every day for a week', 'farming', 1200, 1200, 600, 20, 'Hard', '💪', 'daily_farming', true, 7),
('Gaming Marathon', 'Play 25 games in one day', 'game', 1500, 1500, 750, 21, 'Hard', '🏃', 'play_games_daily', true, 25),
('Score 5000 Points', 'Achieve the elite 5000 point score', 'game', 2000, 2000, 1000, 22, 'Epic', '💎', 'game_score', false, 5000),
('Farming Expert', 'Complete 25 farming cycles', 'farming', 2500, 2500, 1250, 23, 'Epic', '🏆', 'complete_cycles', false, 25),
('Perfect Week Gamer', 'Play games every day for a week', 'game', 1800, 1800, 900, 24, 'Hard', '📅', 'daily_gaming', true, 7),
('Early Bird Champion', 'Start farming before 7 AM for 5 days', 'farming', 1000, 1000, 500, 25, 'Hard', '🐦', 'early_farming_streak', true, 5);

-- LEVEL 20-30: STAKING AND FINANCIAL MASTERY
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('First Stake', 'Make your first staking investment', 'staking', 300, 300, 150, 20, 'Easy', '🔒', 'stake_tokens', false, 100),
('Stake 500 PZPNY', 'Stake at least 500 tokens', 'staking', 600, 600, 300, 22, 'Medium', '💰', 'stake_tokens', false, 500),
('Connect TON Wallet', 'Link your TON wallet for premium features', 'daily', 800, 800, 400, 21, 'Medium', '👛', 'connect_wallet', false, 1),
('Stake 1000 PZPNY', 'Make a significant stake of 1000 tokens', 'staking', 1200, 1200, 600, 24, 'Medium', '🛡️', 'stake_tokens', false, 1000),
('Short Term Staker', 'Stake for 3 months', 'staking', 1500, 1500, 750, 25, 'Medium', '⏰', 'stake_duration', false, 3),
('Stake 2500 PZPNY', 'Invest 2500 tokens in staking', 'staking', 2500, 2500, 1250, 26, 'Hard', '💎', 'stake_tokens', false, 2500),
('Medium Term Investor', 'Stake for 6 months', 'staking', 3000, 3000, 1500, 27, 'Hard', '📈', 'stake_duration', false, 6),
('High Roller', 'Stake 5000 PZPNY at once', 'staking', 5000, 5000, 2500, 28, 'Epic', '👑', 'stake_tokens', false, 5000),
('Long Term Believer', 'Stake for a full year', 'staking', 5000, 5000, 2500, 29, 'Epic', '🏛️', 'stake_duration', false, 12),
('Whale Staker', 'Stake 10000 PZPNY', 'staking', 10000, 10000, 5000, 30, 'Legendary', '🐋', 'stake_tokens', false, 10000);

-- LEVEL 25-35: PREMIUM FEATURES AND ADVANCED CHALLENGES
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Become Premium', 'Upgrade to Premium membership', 'daily', 1000, 1000, 500, 25, 'Medium', '⭐', 'become_premium', false, 1),
('Speed Runner', 'Complete 5 tasks in under 1 hour', 'daily', 1500, 1500, 750, 26, 'Hard', '⚡', 'speed_complete', false, 5),
('Transaction Master', 'Complete 5 token transactions', 'daily', 1200, 1200, 600, 27, 'Medium', '💳', 'make_transactions', false, 5),
('Level 20 Achievement', 'Reach level 20', 'daily', 2000, 2000, 1000, 28, 'Hard', '🎖️', 'reach_level', false, 20),
('Gaming Legend', 'Score 10000 points in any game', 'game', 5000, 5000, 2500, 30, 'Epic', '👑', 'game_score', false, 10000),
('Farming Master', 'Complete 50 farming cycles', 'farming', 5000, 5000, 2500, 31, 'Epic', '🌟', 'complete_cycles', false, 50),
('Referral Master', 'Invite 10 friends successfully', 'referral', 5000, 5000, 2500, 32, 'Epic', '🎯', 'invite_friends', false, 10),
('Monthly Dedication', 'Login every day for 30 days', 'daily', 3000, 3000, 1500, 33, 'Epic', '🗓️', 'login_streak', false, 30),
('Task Completionist', 'Complete 30 different tasks', 'daily', 3000, 3000, 1500, 34, 'Epic', '✅', 'complete_tasks', false, 30),
('Community Leader', 'Help 5 friends complete their first task', 'referral', 2500, 2500, 1250, 35, 'Hard', '🤝', 'help_friends', false, 5);

-- LEVEL 30-40: ELITE CHALLENGES
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Gaming Prodigy', 'Score 15000 points', 'game', 7500, 7500, 3750, 36, 'Epic', '🏆', 'game_score', false, 15000),
('Staking Whale', 'Stake 25000 PZPNY', 'staking', 15000, 15000, 7500, 37, 'Legendary', '🐋', 'stake_tokens', false, 25000),
('Win Streak Legend', 'Win 10 games in a row', 'game', 5000, 5000, 2500, 38, 'Epic', '🔥', 'win_streak', false, 10),
('Level 30 Master', 'Reach the prestigious level 30', 'daily', 5000, 5000, 2500, 39, 'Epic', '🌟', 'reach_level', false, 30),
('Ultimate Farmer', 'Complete 100 farming cycles', 'farming', 10000, 10000, 5000, 40, 'Legendary', '🏅', 'complete_cycles', false, 100),
('Transaction Guru', 'Complete 25 transactions', 'daily', 5000, 5000, 2500, 36, 'Hard', '💰', 'make_transactions', false, 25),
('Social Media Influencer', 'Get 50 people to follow PizzaPenny through your referrals', 'social', 10000, 10000, 5000, 38, 'Legendary', '📱', 'social_influence', false, 50),
('Gaming Marathon Pro', 'Play 100 games in one day', 'game', 7500, 7500, 3750, 39, 'Epic', '🏃', 'play_games_daily', true, 100),
('Diamond Hands', 'Keep tokens staked for 18 months', 'staking', 15000, 15000, 7500, 40, 'Legendary', '💎', 'stake_duration', false, 18);

-- LEVEL 35-45: LEGENDARY ACHIEVEMENTS
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Gaming God', 'Score 25000 points', 'game', 15000, 15000, 7500, 41, 'Legendary', '⚡', 'game_score', false, 25000),
('Referral Empire', 'Invite 25 friends', 'referral', 15000, 15000, 7500, 42, 'Legendary', '👑', 'invite_friends', false, 25),
('Level 40 Elite', 'Reach the elite level 40', 'daily', 10000, 10000, 5000, 43, 'Epic', '🏆', 'reach_level', false, 40),
('Staking Emperor', 'Stake 50000 PZPNY', 'staking', 25000, 25000, 12500, 44, 'Legendary', '👑', 'stake_tokens', false, 50000),
('Ultimate Dedication', 'Login every day for 100 days', 'daily', 15000, 15000, 7500, 45, 'Legendary', '💯', 'login_streak', false, 100),
('Task Master Supreme', 'Complete 75 different tasks', 'daily', 12000, 12000, 6000, 42, 'Legendary', '🎯', 'complete_tasks', false, 75),
('Win Streak Immortal', 'Win 25 games in a row', 'game', 12000, 12000, 6000, 44, 'Legendary', '🔥', 'win_streak', false, 25),
('Community Builder', 'Help 25 friends complete tasks', 'referral', 10000, 10000, 5000, 43, 'Legendary', '🏗️', 'help_friends', false, 25);

-- LEVEL 45-49: ULTIMATE ELITE CHALLENGES
INSERT INTO tasks (title, description, category, reward, reward_tokens, reward_experience, required_level, difficulty, icon, task_type, repeatable, requirement_value) VALUES
('Transcendent Gamer', 'Score 50000 points', 'game', 25000, 25000, 12500, 46, 'Legendary', '🌟', 'game_score', false, 50000),
('Staking Deity', 'Stake 100000 PZPNY', 'staking', 50000, 50000, 25000, 47, 'Legendary', '⚡', 'stake_tokens', false, 100000),
('Referral Legend', 'Invite 50 friends', 'referral', 30000, 30000, 15000, 48, 'Legendary', '🌠', 'invite_friends', false, 50),
('Level 45 Transcendent', 'Reach the transcendent level 45', 'daily', 20000, 20000, 10000, 49, 'Legendary', '🌟', 'reach_level', false, 45),
('Immortal Farmer', 'Complete 200 farming cycles', 'farming', 25000, 25000, 12500, 47, 'Legendary', '🌠', 'complete_cycles', false, 200),
('Perfect Year', 'Login every day for 365 days', 'daily', 50000, 50000, 25000, 48, 'Legendary', '🏆', 'login_streak', false, 365),
('Task Perfectionist', 'Complete 100 different tasks', 'daily', 30000, 30000, 15000, 49, 'Legendary', '💯', 'complete_tasks', false, 100),
('PizzaPenny Champion', 'Master all categories - Ultimate achievement', 'daily', 100000, 100000, 50000, 49, 'Legendary', '👑', 'ultimate_master', false, 1);

-- Set is_active to true for all tasks
UPDATE tasks SET is_active = 1;