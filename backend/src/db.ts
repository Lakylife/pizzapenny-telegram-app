// db.ts
import { getDbPool } from './config/database';

let poolInstance: any;

export async function getPool() {
  if (!poolInstance) {
    poolInstance = await getDbPool();
  }
  return poolInstance;
}

// Legacy export for backward compatibility - mark as deprecated
export const pool = getPool();