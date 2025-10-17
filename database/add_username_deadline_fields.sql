-- Add fields for username requirement tracking
ALTER TABLE users 
ADD COLUMN username_reminder_sent BOOLEAN DEFAULT FALSE AFTER username,
ADD COLUMN username_deadline TIMESTAMP NULL DEFAULT NULL AFTER username_reminder_sent,
ADD COLUMN deletion_scheduled BOOLEAN DEFAULT FALSE AFTER username_deadline;

-- Set deadline for existing users without username (30 days from now)
UPDATE users 
SET username_deadline = DATE_ADD(NOW(), INTERVAL 30 DAY)
WHERE username IS NULL OR username = '';

-- Add index for efficient queries
CREATE INDEX idx_username_deadline ON users(username_deadline, deletion_scheduled);
CREATE INDEX idx_username_reminder ON users(username_reminder_sent, username);