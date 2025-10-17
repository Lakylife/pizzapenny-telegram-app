-- Vytvoř databázi (pokud ještě neexistuje)
CREATE DATABASE IF NOT EXISTS pizzapenny_db;

-- Uděl přístup uživateli pizzapenny_user k celé DB
GRANT ALL PRIVILEGES ON pizzapenny_db.* TO 'pizzapenny_user'@'localhost';

-- Obnov práva
FLUSH PRIVILEGES;

-- Users table
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  telegram_id VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(255) NOT NULL,
  avatar VARCHAR(20) DEFAULT '🧑‍🦲',
  tokens BIGINT DEFAULT 127148,
  level INT DEFAULT 15,
  experience INT DEFAULT 3420,
  is_premium BOOLEAN DEFAULT FALSE,
  premium_expires_at DATETIME DEFAULT NULL,
  wallet_address VARCHAR(255) DEFAULT NULL,
  referral_code VARCHAR(20) UNIQUE,
  referred_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_sync_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
);

-- User statistics
CREATE TABLE user_stats (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total_earned BIGINT DEFAULT 0,
  total_staked BIGINT DEFAULT 0,
  farming_hours INT DEFAULT 0,
  tasks_completed INT DEFAULT 0,
  games_won INT DEFAULT 0,
  achievements_unlocked INT DEFAULT 0,
  daily_tokens_earned BIGINT DEFAULT 0,
  daily_last_updated DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user (user_id)
);

-- Farming sessions
CREATE TABLE farming_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  end_time TIMESTAMP DEFAULT NULL,
  tokens_earned BIGINT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  premium_multiplier DECIMAL(3,2) DEFAULT 1.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Stakes
CREATE TABLE stakes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount BIGINT NOT NULL,
  period_months INT NOT NULL,
  apy DECIMAL(5,2) NOT NULL,
  start_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  end_date TIMESTAMP NOT NULL,
  rewards_earned BIGINT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tasks
CREATE TABLE tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  reward INT NOT NULL,
  category ENUM('social', 'game', 'referral', 'daily', 'staking', 'farming') NOT NULL,
  icon VARCHAR(10),
  max_progress INT DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User tasks progress
CREATE TABLE user_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  task_id INT NOT NULL,
  progress INT DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_task (user_id, task_id)
);

-- Leaderboard (cache)
CREATE TABLE leaderboard_cache (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  rank INT NOT NULL,
  tokens BIGINT NOT NULL,
  level INT NOT NULL,
  daily_earnings BIGINT DEFAULT 0,
  badge ENUM('common', 'uncommon', 'rare', 'epic', 'legendary') DEFAULT 'common',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user (user_id)
);

-- Achievements
CREATE TABLE achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  icon VARCHAR(10),
  requirement_value INT DEFAULT 0,
  requirement_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User achievements
CREATE TABLE user_achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  achievement_id INT NOT NULL,
  unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_achievement (user_id, achievement_id)
);

-- Notifications
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  message TEXT NOT NULL,
  type ENUM('success', 'info', 'warning', 'error') DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Games
CREATE TABLE games (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  icon VARCHAR(10),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Game sessions
CREATE TABLE game_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  game_id INT NOT NULL,
  score INT DEFAULT 0,
  tokens_earned INT DEFAULT 0,
  duration_seconds INT DEFAULT 0,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Premium transactions
CREATE TABLE premium_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount_ton DECIMAL(18,8) NOT NULL,
  transaction_hash VARCHAR(255) UNIQUE NOT NULL,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'pending',
  months_purchased INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP DEFAULT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Token transactions
CREATE TABLE token_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_user_id INT NOT NULL,
  to_user_id INT NOT NULL,
  amount BIGINT NOT NULL,
  fee BIGINT DEFAULT 0,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Token distribution statistics
CREATE TABLE token_statistics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  total_supply BIGINT DEFAULT 360000000,
  presale_sold BIGINT DEFAULT 0,
  free_distributed BIGINT DEFAULT 0,
  staking_pool BIGINT DEFAULT 36000000,
  team_advisors BIGINT DEFAULT 54000000,
  liquidity_pool BIGINT DEFAULT 18000000,
  burned BIGINT DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Presale rounds
CREATE TABLE presale_rounds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  round_number INT NOT NULL,
  allocated BIGINT NOT NULL,
  sold BIGINT DEFAULT 0,
  price DECIMAL(10,8) NOT NULL,
  status ENUM('upcoming', 'active', 'completed') DEFAULT 'upcoming',
  participants INT DEFAULT 0,
  start_date TIMESTAMP DEFAULT NULL,
  end_date TIMESTAMP DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Friends/Referrals
CREATE TABLE friends (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  friend_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_friendship (user_id, friend_id)
);

-- Offline cache
CREATE TABLE offline_cache (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  cache_key VARCHAR(255) NOT NULL,
  cache_data TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_cache (user_id, cache_key)
);

-- Indexes for performance
CREATE INDEX idx_users_telegram_id ON users(telegram_id);
CREATE INDEX idx_users_referral_code ON users(referral_code);
CREATE INDEX idx_farming_sessions_user_active ON farming_sessions(user_id, is_active);
CREATE INDEX idx_stakes_user_active ON stakes(user_id, is_active);
CREATE INDEX idx_leaderboard_rank ON leaderboard_cache(rank);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);
CREATE INDEX idx_game_sessions_user_game ON game_sessions(user_id, game_id);
CREATE INDEX idx_token_transactions_users ON token_transactions(from_user_id, to_user_id);

-- Insert default data
INSERT INTO token_statistics (
  total_supply, presale_sold, free_distributed, 
  staking_pool, team_advisors, liquidity_pool, burned
) VALUES (
  360000000, 0, 0, 36000000, 54000000, 18000000, 0
);

-- Insert presale rounds
INSERT INTO presale_rounds (round_number, allocated, sold, price, status, participants) VALUES
(1, 90000000, 89500000, 0.00005, 'completed', 4520),
(2, 90000000, 22500000, 0.00008, 'active', 1247),
(3, 90000000, 0, 0.00012, 'upcoming', 0),
(4, 90000000, 0, 0.00015, 'upcoming', 0);

-- Insert default tasks
INSERT INTO tasks (title, description, reward, category, icon) VALUES
('Join Telegram', 'Join our official Telegram channel', 200, 'social', '📱'),
('Follow Twitter', 'Follow @lakylife on Twitter/X', 230, 'social', '🐦'),
('Subscribe YouTube', 'Subscribe to our YouTube channel', 150, 'social', '📹'),
('Play 10 Games', 'Complete 10 games this week', 500, 'game', '🎮'),
('Invite 3 Friends', 'Invite friends using your referral code', 1000, 'referral', '👥'),
('Daily Check-in', 'Check in daily for 7 days', 300, 'daily', '📅'),
('Stake 1000 Tokens', 'Stake at least 1000 tokens', 250, 'staking', '💎'),
('Farm for 24h Total', 'Accumulate 24 hours of farming', 800, 'farming', '🌾');

-- Insert default achievements
INSERT INTO achievements (name, description, icon, requirement_value, requirement_type) VALUES
('First Steps', 'Complete your first task', '🏃', 1, 'tasks_completed'),
('Social Butterfly', 'Complete all social tasks', '🦋', 3, 'social_tasks'),
('Game Master', 'Win 50 games', '🎯', 50, 'games_won'),
('Farming Expert', 'Farm for 100 hours total', '🌾', 100, 'farming_hours'),
('Staking Pro', 'Stake over 100,000 tokens', '💎', 100000, 'total_staked'),
('Community Leader', 'Refer 25 active users', '👑', 25, 'referrals'),
('Token Millionaire', 'Reach 1,000,000 tokens', '💰', 1000000, 'tokens'),
('Level Legend', 'Reach level 50', '⭐', 50, 'level');

-- Insert default games
INSERT INTO games (name, description, icon) VALUES
('Pizza Runner', 'Endless runner game', '🏃'),
('Token Clicker', 'Tap to earn tokens', '👆'),
('Farming Simulator', 'Grow your pizza farm', '🌾');