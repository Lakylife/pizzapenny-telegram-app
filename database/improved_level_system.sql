-- SQL Migration for Improved Level System
-- This script adds new tables and columns needed for the improved level system

-- 1. First check if activity_log table exists, create if not
CREATE TABLE IF NOT EXISTS activity_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(50) NOT NULL,
  subtype VARCHAR(50) NULL,
  description TEXT NOT NULL,
  experience_granted INT NOT NULL DEFAULT 0,
  metadata JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_created_at (created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Make sure we have required columns in users table
-- Make sure level can go higher
ALTER TABLE users MODIFY COLUMN level INT UNSIGNED NOT NULL DEFAULT 1;

-- Make sure we're tracking experience properly
ALTER TABLE users MODIFY COLUMN experience BIGINT UNSIGNED NOT NULL DEFAULT 0;

-- Add premium benefits tracking
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_benefits JSON NULL;

-- Add premium bonuses tracking
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_multipliers JSON NULL;

-- 3. Add new table for level progression settings
CREATE TABLE IF NOT EXISTS level_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  min_level INT NOT NULL,
  max_level INT NOT NULL,
  base_experience INT NOT NULL,
  scaling_factor DECIMAL(5,3) NOT NULL,
  premium_scaling_factor DECIMAL(5,3) NOT NULL,
  base_reward INT NOT NULL,
  premium_reward_multiplier DECIMAL(5,3) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_level_range (min_level, max_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Insert default level progression settings
INSERT INTO level_settings 
  (min_level, max_level, base_experience, scaling_factor, premium_scaling_factor, base_reward, premium_reward_multiplier)
VALUES
  (1, 5, 1000, 1.15, 1.08, 1000, 1.5),
  (6, 10, 2000, 1.15, 1.08, 2000, 1.5),
  (11, 20, 4000, 1.18, 1.10, 3500, 1.5),
  (21, 30, 8000, 1.20, 1.12, 6000, 1.5),
  (31, 50, 12000, 1.22, 1.15, 10000, 1.5),
  (51, 100, 20000, 1.25, 1.18, 15000, 1.5)
ON DUPLICATE KEY UPDATE
  base_experience = VALUES(base_experience),
  scaling_factor = VALUES(scaling_factor),
  premium_scaling_factor = VALUES(premium_scaling_factor),
  base_reward = VALUES(base_reward),
  premium_reward_multiplier = VALUES(premium_reward_multiplier);

-- 5. Add improved level rewards tracking
CREATE TABLE IF NOT EXISTS level_rewards_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  level_from INT NOT NULL,
  level_to INT NOT NULL,
  reward_amount INT NOT NULL,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Update existing tables with premium multipliers data
-- This will set default premium multipliers for all users
UPDATE users 
SET premium_multipliers = JSON_OBJECT(
  'farming', 1.33, 
  'staking', 1.25, 
  'task', 1.2, 
  'level', 1.5,
  'experience', 1.2
)
WHERE is_premium = 1 AND premium_multipliers IS NULL;

-- 7. Update premium_benefits for all premium users
UPDATE users 
SET premium_benefits = JSON_OBJECT(
  'xp_boost', '20% more XP from all sources',
  'farming_bonus', '33% more farming rewards',
  'staking_bonus', '25% higher staking APY',
  'level_rewards', '50% bigger level-up rewards',
  'easier_progression', 'Requires less XP to level up'
)
WHERE is_premium = 1 AND premium_benefits IS NULL;

-- 8. Add migration tracking
-- This tracks that this migration was applied
CREATE TABLE IF NOT EXISTS migrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_migration_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO migrations (name) VALUES ('improved_level_system')
ON DUPLICATE KEY UPDATE applied_at = CURRENT_TIMESTAMP;