import { executeQuery } from '../config/database';
import { logger } from './logger';

async function columnExists(table: string, column: string): Promise<boolean> {
  const result = await executeQuery(
    `SELECT COUNT(*) as count FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return result[0].count > 0;
}

export async function runMigrations() {
  try {
    logger.info('Starting database migrations...');

    // Check and add columns in farming_sessions
    if (!(await columnExists('farming_sessions', 'claimed'))) {
      await executeQuery(`ALTER TABLE farming_sessions ADD COLUMN claimed BOOLEAN DEFAULT FALSE`);
    } else {
      logger.warn('Column claimed already exists');
    }

    if (!(await columnExists('farming_sessions', 'claimed_at'))) {
      await executeQuery(`ALTER TABLE farming_sessions ADD COLUMN claimed_at TIMESTAMP DEFAULT NULL`);
    } else {
      logger.warn('Column claimed_at already exists');
    }

    // Check and add columns to users
    if (!(await columnExists('users', 'game_tickets'))) {
      await executeQuery(`ALTER TABLE users ADD COLUMN game_tickets INT DEFAULT 5`);
    } else {
      logger.warn('Column game_tickets already exists');
    }

    if (!(await columnExists('users', 'last_ticket_refresh'))) {
      await executeQuery(`ALTER TABLE users ADD COLUMN last_ticket_refresh TIMESTAMP DEFAULT CURRENT_TIMESTAMP`);
    } else {
      logger.warn('Column last_ticket_refresh already exists');
    }

    // Check and add columns to game_sessions
    if (!(await columnExists('game_sessions', 'tickets_used'))) {
      await executeQuery(`ALTER TABLE game_sessions ADD COLUMN tickets_used INT DEFAULT 1`);
    } else {
      logger.warn('Column tickets_used already exists');
    }

    if (!(await columnExists('game_sessions', 'requires_tickets'))) {
      await executeQuery(`ALTER TABLE game_sessions ADD COLUMN requires_tickets BOOLEAN DEFAULT TRUE`);
    } else {
      logger.warn('Column requires_tickets already exists');
    }

    // Create game_ticket_transactions table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS game_ticket_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        amount INT NOT NULL,
        transaction_type ENUM('refresh', 'purchase', 'game', 'reward', 'admin') NOT NULL,
        reference_id INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `).catch(err => {
      logger.warn('Error creating game_ticket_transactions table:', err.message);
    });

    // Create game_pricing table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS game_pricing (
        id INT AUTO_INCREMENT PRIMARY KEY,
        game_id INT NOT NULL,
        tickets_cost INT DEFAULT 1,
        token_cost INT DEFAULT 0,
        is_premium_only BOOLEAN DEFAULT FALSE,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        UNIQUE KEY unique_game (game_id)
      )
    `).catch(err => {
      logger.warn('Error creating game_pricing table:', err.message);
    });

    // Insert default pricing
    await executeQuery(`
      INSERT IGNORE INTO game_pricing (game_id, tickets_cost, token_cost, is_premium_only)
      SELECT id, 1, 0, FALSE FROM games WHERE name = 'Pizza Collector'
    `).catch(err => {
      logger.warn('Error inserting default pricing:', err.message);
    });

    // Create user_wallets table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS user_wallets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        wallet_address VARCHAR(255) NOT NULL,
        has_received_reward TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY (user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `).catch(err => {
      logger.warn('Error creating user_wallets table:', err.message);
    });

    logger.info('✅ Database migrations completed successfully');
  } catch (error) {
    logger.error('❌ Error running migrations:', error);
  }
}
