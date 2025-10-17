-- database/performance_indexes.sql
-- Critical performance indexes for PizzaPenny application
-- These indexes address the most common slow queries identified in performance analysis

-- User stats table optimizations
CREATE INDEX IF NOT EXISTS idx_user_stats_updated_at ON user_stats(updated_at);
CREATE INDEX IF NOT EXISTS idx_user_stats_tokens_desc ON user_stats(tokens DESC);

-- Farming sessions optimizations
CREATE INDEX IF NOT EXISTS idx_farming_sessions_user_active ON farming_sessions(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_farming_sessions_created_at ON farming_sessions(created_at);

-- Notifications optimizations
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- User activity optimizations  
CREATE INDEX IF NOT EXISTS idx_user_activity_user_time ON user_activity(user_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_user_activity_type ON user_activity(activity_type);

-- Users table optimizations
CREATE INDEX IF NOT EXISTS idx_users_tokens_desc ON users(tokens DESC);
CREATE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id);
CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code);

-- Game sessions optimizations
CREATE INDEX IF NOT EXISTS idx_game_sessions_user_id ON game_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_game_sessions_created_at ON game_sessions(created_at);

-- Tasks and achievements optimizations
CREATE INDEX IF NOT EXISTS idx_user_tasks_user_completed ON user_tasks(user_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_earned ON user_achievements(user_id, earned_at);

-- Token transactions optimizations
CREATE INDEX IF NOT EXISTS idx_token_transactions_user_type ON token_transactions(user_id, transaction_type);
CREATE INDEX IF NOT EXISTS idx_token_transactions_created_at ON token_transactions(created_at);

-- Staking optimizations
CREATE INDEX IF NOT EXISTS idx_staking_positions_user_active ON staking_positions(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_staking_positions_end_date ON staking_positions(end_date);

-- Level tracking optimizations
CREATE INDEX IF NOT EXISTS idx_user_level_rewards_user_level ON user_level_rewards(user_id, level);
CREATE INDEX IF NOT EXISTS idx_user_level_rewards_claimed ON user_level_rewards(claimed_at);

-- Composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created ON notifications(user_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_farming_user_active_created ON farming_sessions(user_id, is_active, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_user_type_time ON user_activity(user_id, activity_type, timestamp);