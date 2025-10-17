import { Router } from 'express';
import { SeasonService } from '../services/seasonService';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { executeQuery } from '../config/database';

const router = Router();

// Get current season info
router.get('/current', authenticateToken, async (req, res) => {
  try {
    const season = await SeasonService.getCurrentSeason();
    
    if (!season) {
      return res.status(404).json({
        success: false,
        message: 'No active season found'
      });
    }

    res.json({
      success: true,
      data: {
        id: season.id,
        name: season.name,
        endDate: season.end_date,
        rewards: season.rewards,
        status: season.status
      }
    });
  } catch (error) {
    console.error('Error fetching current season:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch season information'
    });
  }
});

// Get season leaderboard
router.get('/leaderboard', authenticateToken, async (req, res) => {
  try {
    const leaderboard = await SeasonService.getSeasonLeaderboard();
    
    res.json({
      success: true,
      data: leaderboard
    });
  } catch (error) {
    console.error('Error fetching season leaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch leaderboard'
    });
  }
});

// Get season rewards for a user
router.get('/rewards', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const season = await SeasonService.getCurrentSeason();
    
    if (!season) {
      return res.json({
        success: true,
        data: {
          currentSeason: null,
          userRewards: [],
          totalRewards: 0,
          position: null
        }
      });
    }
    
    // Get user's position in current season
    const leaderboard = await SeasonService.getSeasonLeaderboard();
    const userPosition = leaderboard.findIndex(u => u.id === userId) + 1;
    
    // Get user's rewards history
    const rewardsQuery = await executeQuery(
      `SELECT sr.*, s.name as season_name 
       FROM season_rewards sr 
       JOIN seasons s ON sr.season_id = s.id 
       WHERE sr.user_id = ? 
       ORDER BY sr.id DESC`,
      [userId]
    );
    
    const totalRewards = rewardsQuery.reduce((sum: number, reward: any) => {
      if (reward.reward_type === 'tokens') {
        return sum + reward.reward_amount;
      }
      return sum;
    }, 0);
    
    res.json({
      success: true,
      data: {
        currentSeason: {
          id: season.id,
          name: season.name,
          endDate: season.end_date,
          rewards: season.rewards
        },
        userRewards: rewardsQuery,
        totalRewards,
        position: userPosition || null
      }
    });
  } catch (error) {
    console.error('Error fetching season rewards:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch season rewards'
    });
  }
});

export default router;