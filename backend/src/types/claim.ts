export interface UserClaim {
  campaign_id: number;
  claimed_amount: string; // BIGINT may be returned as string
  claim_date: Date;
}