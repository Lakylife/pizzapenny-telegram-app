-- Add verification columns to tasks table
ALTER TABLE tasks 
ADD COLUMN task_type VARCHAR(50) DEFAULT 'click',
ADD COLUMN target_url VARCHAR(255),
ADD COLUMN social_platform VARCHAR(50),
ADD COLUMN requirement_value INT DEFAULT 1,
ADD COLUMN verification_method VARCHAR(20) DEFAULT 'manual';

-- Update existing tasks with proper types
UPDATE tasks SET task_type = 'social_follow', target_url = 'https://t.me/pizzapenny', social_platform = 'telegram' WHERE title LIKE '%Telegram%';
UPDATE tasks SET task_type = 'social_follow', target_url = 'https://twitter.com/pizzapenny', social_platform = 'twitter' WHERE title LIKE '%Twitter%';
UPDATE tasks SET task_type = 'social_follow', target_url = 'https://youtube.com/@pizzapenny', social_platform = 'youtube' WHERE title LIKE '%YouTube%';
UPDATE tasks SET task_type = 'play_games', requirement_value = 10 WHERE title LIKE '%10 Games%';
UPDATE tasks SET task_type = 'referral', requirement_value = 3 WHERE title LIKE '%3 Friends%';
UPDATE tasks SET task_type = 'daily_login', requirement_value = 7 WHERE title LIKE '%Daily Check-in%';
UPDATE tasks SET task_type = 'stake_tokens', requirement_value = 1000 WHERE title LIKE '%Stake 1000%';
UPDATE tasks SET task_type = 'farm_time', requirement_value = 24 WHERE title LIKE '%Farm for 24h%';

-- Add progress tracking for complex tasks
ALTER TABLE user_tasks 
ADD COLUMN last_progress_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Create task verification logs
CREATE TABLE IF NOT EXISTS task_verifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    task_id INT NOT NULL,
    verification_data JSON,
    verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (task_id) REFERENCES tasks(id)
);

-- Create daily performance tracking
CREATE TABLE IF NOT EXISTS daily_performance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    tasks_completed INT DEFAULT 0,
    tokens_earned INT DEFAULT 0,
    xp_earned INT DEFAULT 0,
    games_played INT DEFAULT 0,
    referrals_made INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_date (user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id)
);