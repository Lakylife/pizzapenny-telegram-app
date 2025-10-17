-- Add game tickets column to users table
ALTER TABLE users 
ADD COLUMN game_tickets INT DEFAULT 5,
ADD COLUMN last_ticket_refresh TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Add tickets used tracking to game_sessions
ALTER TABLE game_sessions
ADD COLUMN tickets_used INT DEFAULT 1,
ADD COLUMN requires_tickets BOOLEAN DEFAULT TRUE;

-- Create game ticket transactions table
CREATE TABLE game_ticket_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount INT NOT NULL,
  transaction_type ENUM('refresh', 'purchase', 'game', 'reward', 'admin') NOT NULL,
  reference_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create game pricing table
CREATE TABLE game_pricing (
  id INT AUTO_INCREMENT PRIMARY KEY,
  game_id INT NOT NULL,
  tickets_cost INT DEFAULT 1,
  token_cost INT DEFAULT 0,
  is_premium_only BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  UNIQUE KEY unique_game (game_id)
);

-- Insert default pricing for existing games (compatible with schema.sql game names)
INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
SELECT id, 1, 0, FALSE FROM games WHERE name = 'Pizza Collector' LIMIT 1;

INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
SELECT id, 3, 0, TRUE FROM games WHERE name = 'Rocket Runner' LIMIT 1;

INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
SELECT id, 3, 0, TRUE FROM games WHERE name = 'Treasure Hunt' LIMIT 1;

INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
SELECT id, 5, 0, TRUE FROM games WHERE name = 'Memory Master' LIMIT 1;

INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
SELECT id, 5, 0, TRUE FROM games WHERE name = 'Speed Clicker' LIMIT 1;