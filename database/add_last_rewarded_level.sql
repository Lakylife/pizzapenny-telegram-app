-- Add last_rewarded_level column to users table
ALTER TABLE users
ADD COLUMN last_rewarded_level INT DEFAULT 0 AFTER level;

-- Create token_transactions table if it doesn't exist
CREATE TABLE IF NOT EXISTS token_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_id INT NOT NULL,
  amount INT NOT NULL,
  type VARCHAR(50) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recipient_id) REFERENCES users(id)
);