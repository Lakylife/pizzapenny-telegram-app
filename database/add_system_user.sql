-- Add a system user for handling system-generated rewards
-- First check if the system user already exists
SELECT COUNT(*) INTO @system_user_exists FROM users WHERE id = 1 AND telegram_id = 'SYSTEM';

-- If system user doesn't exist, create it
SET @sql = IF(
    @system_user_exists = 0,
    "INSERT INTO users (id, telegram_id, username, tokens, level, experience, is_premium) 
     VALUES (1, 'SYSTEM', 'System', 0, 99, 0, 1)
     ON DUPLICATE KEY UPDATE telegram_id = 'SYSTEM', username = 'System'",
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Alternatively, modify token_transactions to allow NULL for from_user_id
ALTER TABLE token_transactions MODIFY COLUMN from_user_id INT NULL;