-- optimize-db.sql
-- Database optimization queries

-- Add indexes for frequently queried columns
ALTER TABLE notifications ADD INDEX idx_user_created (user_id, created_at);
ALTER TABLE notifications ADD INDEX idx_user_read (user_id, is_read);

ALTER TABLE user_stats ADD INDEX idx_user_updated (user_id, updated_at);

ALTER TABLE game_sessions ADD INDEX idx_user_status (user_id, status);
ALTER TABLE game_sessions ADD INDEX idx_user_created (user_id, created_at);

ALTER TABLE farming_sessions ADD INDEX idx_user_active (user_id, active);
ALTER TABLE farming_sessions ADD INDEX idx_user_updated (user_id, updated_at);

-- Optimize notification queries
ALTER TABLE notifications ADD INDEX idx_created_at (created_at);

-- Clean up old processed notifications (keep last 30 days)
DELETE FROM notifications 
WHERE created_at < DATE_SUB(NOW(), INTERVAL 30 DAY) 
AND is_read = 1;

-- Analyze tables for query optimization
ANALYZE TABLE users;
ANALYZE TABLE notifications;
ANALYZE TABLE user_stats;
ANALYZE TABLE game_sessions;
ANALYZE TABLE farming_sessions;