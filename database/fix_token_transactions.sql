-- Fix token_transactions table to handle level_reward transactions

-- First check if we need to add a recipient_id column to support existing code
SELECT COUNT(*) INTO @token_field_exist FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'token_transactions' AND COLUMN_NAME = 'recipient_id';

-- If recipient_id doesn't exist but to_user_id does exist, add recipient_id as an alias
SET @sql = IF(
    @token_field_exist = 0,
    'ALTER TABLE token_transactions ADD COLUMN recipient_id INT NULL, ADD CONSTRAINT fk_recipient FOREIGN KEY (recipient_id) REFERENCES users(id)',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add a 'type' column if it doesn't exist yet
SELECT COUNT(*) INTO @type_field_exist FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'token_transactions' AND COLUMN_NAME = 'type';

-- If type doesn't exist, add it
SET @sql = IF(
    @type_field_exist = 0,
    "ALTER TABLE token_transactions ADD COLUMN type VARCHAR(50) DEFAULT 'transfer' AFTER fee",
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add a 'description' column if it doesn't exist yet
SELECT COUNT(*) INTO @desc_field_exist FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'token_transactions' AND COLUMN_NAME = 'description';

-- If description doesn't exist, add it
SET @sql = IF(
    @desc_field_exist = 0,
    'ALTER TABLE token_transactions ADD COLUMN description TEXT AFTER type',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Make from_user_id and to_user_id nullable to support system-based transactions like level rewards
-- where there might not be a sender
ALTER TABLE token_transactions MODIFY COLUMN from_user_id INT NULL;
ALTER TABLE token_transactions MODIFY COLUMN to_user_id INT NULL;