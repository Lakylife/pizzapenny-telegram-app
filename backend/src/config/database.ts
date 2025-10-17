import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const poolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'passwords',
  database: process.env.DB_NAME || 'lakylife_db',
  port: parseInt(process.env.DB_PORT || '3306'),
  waitForConnections: true,
  connectionLimit: process.env.NODE_ENV === 'production' ? 200 : 100,
  queueLimit: 1000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 5000,
  connectTimeout: 60000,
  // Removed invalid options: acquireTimeout, timeout
  maxIdle: 100,
  idleTimeout: 30000,
  multipleStatements: false,
  dateStrings: true,
  namedPlaceholders: true,
};

let pool: mysql.Pool;

export async function getDbPool(): Promise<mysql.Pool> {
  if (!pool) {
    try {
      pool = mysql.createPool(poolConfig);
      console.log('Database pool initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database pool:', error);
      throw error;
    }
  }
  return pool;
}

export async function executeQuery<T = any>(
  query: string,
  params?: any[],
  maxRetries: number = 3
): Promise<T> {
  let modifiedQuery = query.includes('is_presale_premium')
    ? query.replace(/,?\s*u\.is_presale_premium/g, '')
    : query;

  if (modifiedQuery.includes('username_deadline, username_reminder_sent, deletion_scheduled')) {
    modifiedQuery = modifiedQuery.replace(', username_deadline, username_reminder_sent, deletion_scheduled', '');
    console.log('🔧 [DB FIX] Removed problematic username fields from query');
  }

  const connection = await getDbPool();
  let retries = 0;

  while (true) {
    try {
      const [rows] = await connection.query(modifiedQuery, params);
      return rows as T;
    } catch (error: any) {
      if (
        error.code === 'ER_BAD_FIELD_ERROR' &&
        error.message.includes("Unknown column 'u.is_presale_premium'")
      ) {
        const fixedQuery = modifiedQuery.replace(/u\.is_presale_premium/g, 'FALSE as is_presale_premium');
        console.log('Using fallback query with FALSE as is_presale_premium');
        const [rows] = await connection.query(fixedQuery, params);
        return rows as T;
      }

      if (
        error.code === 'ER_BAD_FIELD_ERROR' &&
        (error.message.includes("Unknown column 'username_deadline'") ||
          error.message.includes("Unknown column 'username_reminder_sent'") ||
          error.message.includes("Unknown column 'deletion_scheduled'"))
      ) {
        console.log('🔧 [DB FIX] Handling problematic username fields in query');
        let fixedQuery = modifiedQuery
          .replace(/,?\s*username_deadline\s*/g, '')
          .replace(/,?\s*username_reminder_sent\s*/g, '')
          .replace(/,?\s*deletion_scheduled\s*/g, '');

        if (fixedQuery.includes('SELECT *')) {
          fixedQuery = fixedQuery.replace(
            'SELECT *',
            'SELECT id, telegram_id, username, first_name, last_name, avatar, tokens, presale_tokens, level, experience, is_premium, referral_code, referred_by, created_at, updated_at, last_sync_at, timezone'
          );
        }

        console.log('🔧 [DB FIX] Using fixed query without problematic username fields');
        const [rows] = await connection.query(fixedQuery, params);
        return rows as T;
      }

      const isRetryableError =
        error.code === 'ER_LOCK_DEADLOCK' ||
        error.code === 'ER_LOCK_WAIT_TIMEOUT' ||
        error.errno === 1213 ||
        error.errno === 1205;

      if (isRetryableError && retries < maxRetries) {
        retries++;
        const delay = Math.floor(100 * Math.pow(2, retries));
        console.log(
          `Database query failed with error ${error.code}, retrying (${retries}/${maxRetries}) after ${delay}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      console.error('Query execution failed:', error);
      throw error;
    }
  }
}

export async function getConnection(maxRetries: number = 5): Promise<mysql.PoolConnection> {
  const pool = await getDbPool();
  let retries = 0;

  while (true) {
    try {
      const connection = await pool.getConnection();
      console.log('Database connection acquired');
      return connection;
    } catch (error: any) {
      const isRetryableError =
        error.code === 'ER_CONNECTION_TIMEOUT' ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ECONNREFUSED' ||
        error.code === 'POOL_CLOSED' ||
        error.code === 'ER_LOCK_DEADLOCK' ||
        error.errno === 1213 ||
        error.message?.includes('Queue limit reached') ||
        error.message?.includes('too many connections') ||
        error.code === undefined;

      if (isRetryableError && retries < maxRetries) {
        retries++;
        const delay = Math.floor(300 * Math.pow(2, retries - 1));
        console.log(
          `Database connection failed: ${
            error.message || error.code || 'unknown error'
          }, retrying (${retries}/${maxRetries}) after ${delay}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      if (
        retries >= maxRetries &&
        (error.message?.includes('Queue limit reached') || error.code === undefined)
      ) {
        console.log('Final attempt to get database connection after waiting...');
        await new Promise((resolve) => setTimeout(resolve, 2000));
        try {
          return await pool.getConnection();
        } catch (finalError) {
          console.error('Final attempt to get connection failed:', finalError.message);
          throw finalError;
        }
      }

      console.error('Failed to acquire database connection:', error);
      throw error;
    }
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    try {
      await pool.end();
      console.log('Database pool closed');
    } catch (error) {
      console.error('Failed to close database pool:', error);
      throw error;
    }
  }
}