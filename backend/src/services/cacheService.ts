// services/cacheService.ts
import { redis } from './redisService';

export class CacheService {
  private static readonly DEFAULT_TTL = 300; // 5 minutes
  
  static async get<T>(key: string): Promise<T | null> {
    try {
      const cached = await redis.get(key);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      console.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  }
  
  static async set(key: string, value: any, ttl: number = this.DEFAULT_TTL): Promise<void> {
    try {
      await redis.setex(key, ttl, JSON.stringify(value));
    } catch (error) {
      console.error(`Cache set error for key ${key}:`, error);
    }
  }
  
  static async invalidate(pattern: string): Promise<void> {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      console.error(`Cache invalidation error for pattern ${pattern}:`, error);
    }
  }
  
  // Cache keys generators
  static getUserProfileKey(userId: number): string {
    return `user:profile:${userId}`;
  }
  
  static getLeaderboardKey(type: string, period: string): string {
    return `leaderboard:${type}:${period}`;
  }
  
  static getReferralStatsKey(userId: number): string {
    return `referral:stats:${userId}`;
  }
  
  static getFarmingStatusKey(userId: number): string {
    return `farming:status:${userId}`;
  }
  
  static getNotificationsKey(userId: number, page: number = 1): string {
    return `notifications:${userId}:${page}`;
  }
}