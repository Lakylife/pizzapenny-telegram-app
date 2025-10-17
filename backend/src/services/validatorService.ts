import { executeQuery } from '../config/database';

interface Validator {
  id: number;
  user_id: number;
  wallet_address: string;
  status: 'active' | 'inactive' | 'pending' | 'suspended';
  stake_amount: number;
  validator_key: string | null;
  last_seen: Date | null;
  created_at: Date;
  updated_at: Date;
  validator_id: string;
  validator_name: string | null;
  api_secret: string | null;
  wallet_name: string;
}

export async function getValidatorsByUserId(userId: number): Promise<Validator[]> {
  const query = `
    SELECT v.*, ubw.wallet_name 
    FROM validators v
    JOIN user_blockchain_wallets ubw ON v.wallet_address = ubw.wallet_address
    WHERE v.user_id = ? AND v.status = 'active'
  `;
  try {
    const validators = await executeQuery<Validator[]>(query, [userId]);
    console.log(`Fetched ${validators.length} active validators for user ${userId}`);
    return validators;
  } catch (error) {
    console.error(`Error fetching validators for user ${userId}:`, error);
    throw error;
  }
}