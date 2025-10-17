-- Create seasons table for managing leaderboard seasons
CREATE TABLE IF NOT EXISTS seasons (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  status ENUM('active', 'completed', 'processing') DEFAULT 'active',
  rewards JSON NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Create season_rewards table for tracking distributed rewards
CREATE TABLE IF NOT EXISTS season_rewards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  season_id INT NOT NULL,
  user_id INT NOT NULL,
  position INT NOT NULL,
  reward_type ENUM('tokens', 'xp', 'premium_days') NOT NULL,
  reward_amount INT NOT NULL,
  claimed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (season_id) REFERENCES seasons(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE KEY unique_season_user (season_id, user_id)
);

-- Insert initial season (7 days from now)
INSERT INTO seasons (name, start_date, end_date, rewards) VALUES (
  'Season 1 - Winter Challenge',
  NOW(),
  DATE_ADD(NOW(), INTERVAL 7 DAY),
  JSON_OBJECT(
    '1', JSON_ARRAY(
      JSON_OBJECT('type', 'tokens', 'amount', 15000),
      JSON_OBJECT('type', 'xp', 'amount', 5000)
    ),
    '2-3', JSON_ARRAY(
      JSON_OBJECT('type', 'tokens', 'amount', 7500),
      JSON_OBJECT('type', 'xp', 'amount', 2500)
    ),
    '4-10', JSON_ARRAY(
      JSON_OBJECT('type', 'tokens', 'amount', 3000),
      JSON_OBJECT('type', 'premium_days', 'amount', 7)
    )
  )
);