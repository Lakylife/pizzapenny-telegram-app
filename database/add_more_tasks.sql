-- database/add_more_tasks.sql
-- Přidání více zajímavých tasků pro uživatele

-- Daily Tasks (denní úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('Daily Login Streak', 'Přihlas se 7 dní v řadě', 'daily', 50, 100, 500, 'Easy', 'calendar', true, 'login_streak', '{"type": "login_streak", "value": 7}'),
('Check Balance', 'Zkontroluj svůj zůstatek tokenů', 'daily', 10, 20, 50, 'Easy', 'coins', true, 'check_balance', '{"type": "check_balance", "value": 1}'),
('Visit Profile', 'Navštiv svůj profil a zkontroluj statistiky', 'daily', 15, 30, 75, 'Easy', 'user', true, 'visit_profile', '{"type": "visit_profile", "value": 1}'),
('Morning Activity', 'Buď aktivní mezi 6:00-9:00', 'daily', 30, 60, 200, 'Medium', 'sun', true, 'time_activity', '{"type": "time_activity", "start": 6, "end": 9}'),
('Evening Check-in', 'Přihlas se mezi 18:00-22:00', 'daily', 25, 50, 150, 'Easy', 'moon', true, 'time_activity', '{"type": "time_activity", "start": 18, "end": 22}');

-- Social Tasks (sociální úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, target_url, social_platform) VALUES
('Follow PizzaPenny Twitter', 'Sleduj nás na Twitteru/X pro nejnovější novinky', 'social', 100, 200, 1000, 'Easy', 'twitter', false, 'social_follow', 'https://x.com/pizzapenny_com', 'twitter'),
('Follow Instagram', 'Sleduj náš Instagram pro obrázky a videa', 'social', 100, 200, 1000, 'Easy', 'heart', false, 'social_follow', 'https://instagram.com/pizzapenny', 'instagram'),
('Join Telegram Channel', 'Připoj se k našemu Telegram kanálu', 'social', 150, 300, 1500, 'Easy', 'send', false, 'social_follow', 'https://t.me/pizzapenny_news', 'telegram'),
('Join Discord Server', 'Připoj se k naší Discord komunitě', 'social', 150, 300, 1500, 'Medium', 'users', false, 'social_follow', 'https://discord.gg/pizzapenny', 'discord'),
('Follow Medium Blog', 'Sleduj náš Medium blog pro články', 'social', 75, 150, 750, 'Easy', 'book', false, 'social_follow', 'https://medium.com/@pizzapenny', 'medium'),
('Like Facebook Page', 'Lajkni naši Facebook stránku', 'social', 100, 200, 1000, 'Easy', 'thumbs-up', false, 'social_follow', 'https://facebook.com/pizzapenny', 'facebook'),
('Subscribe YouTube', 'Odebírej náš YouTube kanál', 'social', 125, 250, 1250, 'Medium', 'play', false, 'social_follow', 'https://youtube.com/@pizzapenny', 'youtube'),
('Follow Binance Square', 'Sleduj nás na Binance Square', 'social', 200, 400, 2000, 'Medium', 'trending-up', false, 'social_follow', 'https://www.binance.com/en/square/profile/PizzaPenny', 'binance');

-- Game Tasks (herní úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('Play Pizza Game', 'Zahraj si Pizza hru alespoň 3x', 'game', 50, 100, 300, 'Easy', 'gamepad2', true, 'play_game', '{"type": "play_game", "game": "pizza", "value": 3}'),
('Score 1000+ Points', 'Dosáhni skóre 1000+ bodů v Pizza hře', 'game', 100, 200, 500, 'Medium', 'target', false, 'game_score', '{"type": "game_score", "game": "pizza", "value": 1000}'),
('Score 5000+ Points', 'Dosáhni skóre 5000+ bodů v Pizza hře', 'game', 300, 600, 1500, 'Hard', 'trophy', false, 'game_score', '{"type": "game_score", "game": "pizza", "value": 5000}'),
('Play 10 Games Today', 'Zahraj si 10 her během dne', 'game', 200, 400, 1000, 'Medium', 'clock', true, 'play_games_daily', '{"type": "play_games_daily", "value": 10}'),
('Win Streak 5', 'Vyhraj 5 her za sebou', 'game', 500, 1000, 2500, 'Epic', 'zap', false, 'win_streak', '{"type": "win_streak", "value": 5}');

-- Referral Tasks (referenční úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('Invite First Friend', 'Pozvi svého prvního přítele', 'referral', 200, 400, 2000, 'Easy', 'user-plus', false, 'invite_friends', '{"type": "invite_friends", "value": 1}'),
('Invite 5 Friends', 'Pozvi 5 přátel do PizzaPenny', 'referral', 500, 1000, 5000, 'Medium', 'users', false, 'invite_friends', '{"type": "invite_friends", "value": 5}'),
('Invite 10 Friends', 'Pozvi 10 přátel do PizzaPenny', 'referral', 1000, 2000, 10000, 'Hard', 'crown', false, 'invite_friends', '{"type": "invite_friends", "value": 10}'),
('Active Referrals', 'Měj 3 aktivní referraly tento týden', 'referral', 300, 600, 3000, 'Medium', 'activity', true, 'active_referrals', '{"type": "active_referrals", "value": 3, "period": "week"}'),
('Referral Master', 'Pozvi 25 přátel (Ultimate challenge)', 'referral', 2500, 5000, 25000, 'Epic', 'star', false, 'invite_friends', '{"type": "invite_friends", "value": 25}');

-- Staking Tasks (staking úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('First Stake', 'Proveď svůj první stake', 'staking', 100, 200, 1000, 'Easy', 'lock', false, 'stake_tokens', '{"type": "stake_tokens", "min_amount": 100}'),
('Stake 1000 PZPNY', 'Nastakuj alespoň 1000 PZPNY', 'staking', 200, 400, 2000, 'Medium', 'shield', false, 'stake_tokens', '{"type": "stake_tokens", "min_amount": 1000}'),
('Stake 5000 PZPNY', 'Nastakuj alespoň 5000 PZPNY', 'staking', 500, 1000, 5000, 'Hard', 'diamond', false, 'stake_tokens', '{"type": "stake_tokens", "min_amount": 5000}'),
('Long Term Staker', 'Nastakuj na 6 měsíců', 'staking', 1000, 2000, 10000, 'Hard', 'calendar', false, 'stake_duration', '{"type": "stake_duration", "months": 6}'),
('HODLer Champion', 'Nastakuj na 12 měsíců', 'staking', 2000, 4000, 20000, 'Epic', 'crown', false, 'stake_duration', '{"type": "stake_duration", "months": 12}'),
('Weekly Staker', 'Nastakuj každý týden po dobu měsíce', 'staking', 800, 1600, 8000, 'Hard', 'repeat', true, 'weekly_staking', '{"type": "weekly_staking", "weeks": 4}');

-- Farming Tasks (farming úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('Start Farming', 'Zahaj svůj první farming cyklus', 'farming', 50, 100, 500, 'Easy', 'sprout', false, 'start_farming', '{"type": "start_farming", "value": 1}'),
('Complete 5 Cycles', 'Dokončí 5 farming cyklů', 'farming', 250, 500, 2500, 'Medium', 'leaf', false, 'complete_cycles', '{"type": "complete_cycles", "value": 5}'),
('Complete 10 Cycles', 'Dokončí 10 farming cyklů', 'farming', 500, 1000, 5000, 'Hard', 'tree', false, 'complete_cycles', '{"type": "complete_cycles", "value": 10}'),
('Daily Farmer', 'Farmi každý den po dobu týdne', 'farming', 350, 700, 3500, 'Medium', 'sun', true, 'daily_farming', '{"type": "daily_farming", "days": 7}'),
('Farming Master', 'Dokončí 50 farming cyklů', 'farming', 2000, 4000, 20000, 'Epic', 'award', false, 'complete_cycles', '{"type": "complete_cycles", "value": 50}'),
('Early Bird Farmer', 'Nastartuj farming před 8:00', 'farming', 100, 200, 1000, 'Medium', 'sunrise', true, 'early_farming', '{"type": "early_farming", "hour": 8}');

-- Special Tasks (speciální úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('First Purchase', 'Proveď svůj první nákup v obchodě', 'special', 300, 600, 3000, 'Medium', 'shopping-bag', false, 'make_purchase', '{"type": "make_purchase", "min_amount": 1}'),
('Level Up Master', 'Dosáhni úrovně 10', 'special', 1000, 2000, 10000, 'Hard', 'trending-up', false, 'reach_level', '{"type": "reach_level", "value": 10}'),
('Premium Member', 'Staň se Premium členem', 'special', 500, 1000, 5000, 'Medium', 'crown', false, 'become_premium', '{"type": "become_premium"}'),
('Wallet Connect', 'Připoj svou TON peněženku', 'special', 200, 400, 2000, 'Medium', 'wallet', false, 'connect_wallet', '{"type": "connect_wallet"}'),
('Transaction Master', 'Proveď 10 transakcí', 'special', 800, 1600, 8000, 'Hard', 'credit-card', false, 'make_transactions', '{"type": "make_transactions", "value": 10}'),
('Community Champion', 'Buď aktivní ve všech sociálních sítích', 'special', 1500, 3000, 15000, 'Epic', 'heart', false, 'social_complete', '{"type": "social_complete", "platforms": 5}');

-- Achievement Tasks (úspěchové úkoly)
INSERT INTO tasks (title, description, category, points, xp_reward, token_reward, difficulty, icon, repeatable, task_type, requirements) VALUES
('Speed Runner', 'Dokončí 5 úkolů za méně než 1 hodinu', 'achievement', 400, 800, 4000, 'Hard', 'zap', false, 'speed_complete', '{"type": "speed_complete", "tasks": 5, "time_limit": 3600}'),
('Task Master', 'Dokončí 50 úkolů celkem', 'achievement', 1200, 2400, 12000, 'Epic', 'target', false, 'complete_tasks', '{"type": "complete_tasks", "value": 50}'),
('Early Adopter', 'Buď mezi prvními 1000 uživateli', 'achievement', 2000, 4000, 20000, 'Epic', 'star', false, 'early_adopter', '{"type": "early_adopter", "user_number": 1000}'),
('Loyalty Bonus', 'Přihlas se 30 dní v řadě', 'achievement', 1500, 3000, 15000, 'Epic', 'award', false, 'login_streak', '{"type": "login_streak", "value": 30}'),
('Weekend Warrior', 'Buď aktivní každý víkend po dobu měsíce', 'achievement', 600, 1200, 6000, 'Hard', 'calendar', true, 'weekend_activity', '{"type": "weekend_activity", "weeks": 4}');