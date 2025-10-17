// utils/database.ts
import mysql from 'mysql2/promise';
import { getDbPool } from '../config/database';

export async function initializeDatabase(): Promise<void> {
  try {
    const pool = await getDbPool();
    
    // Test the connection
    await pool.execute('SELECT 1');
    
    console.log('Database connection established successfully');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}