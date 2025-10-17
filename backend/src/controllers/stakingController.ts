// controllers/stakingController.ts
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';
import { createNotification } from './notificationsController';
import { notificationService } from '../services/notificationService';
import { getLevelBonus, getBonusMultiplier } from '../config/levelBonuses';
import UserLogger from '../utils/userLogger';

export async function createStake(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  const userId = req.user!.id;
  const userTelegramId = req.user!.telegram_id;
  
  UserLogger.staking('CREATE_STAKE_ATTEMPT', {
    userId,
    telegramId: userTelegramId,
    requestBody: req.body
  }, userTelegramId, req);
  
  try {
    const { amount, period_months, planId } = req.body;
    
    UserLogger.staking('CREATE_STAKE_PARAMS', { 
      amount, 
      period_months, 
      planId,
      userId 
    }, userTelegramId, req);
    
    // Handle both period_months and planId
    let stakePeriod = period_months;
    let finalPlanId = planId;
    
    if (planId && !period_months) {
      if (planId === 1) stakePeriod = 3;
      else if (planId === 2) stakePeriod = 6;
      else if (planId === 3) stakePeriod = 12;
    } else if (period_months && !planId) {
      // Map period to planId for database compatibility
      if (period_months === 3) finalPlanId = 1;
      else if (period_months === 6) finalPlanId = 2;
      else if (period_months === 12) finalPlanId = 3;
    }

    if (!amount || (!stakePeriod && !finalPlanId)) {
      UserLogger.staking('CREATE_STAKE_VALIDATION_ERROR', {
        amount,
        stakePeriod,
        finalPlanId,
        requestBody: req.body
      }, userTelegramId, req);
      
      return res.status(400).json({ 
        success: false, 
        message: 'Amount and staking period (or plan ID) required' 
      });
    }

    // Ensure amount is a number
    const numAmount = Number(amount);
    
    if (isNaN(numAmount) || numAmount < 1000) {
      UserLogger.staking('CREATE_STAKE_AMOUNT_ERROR', {
        amount,
        numAmount,
        isNaN: isNaN(numAmount),
        requestBody: req.body
      }, userTelegramId, req);
      
      return res.status(400).json({ 
        success: false, 
        message: isNaN(numAmount) ? 'Invalid amount' : 'Minimum stake amount is 1000 tokens' 
      });
    }
    
    // Ensure finalPlanId is valid
    if (!finalPlanId || ![1, 2, 3].includes(finalPlanId)) {
      UserLogger.staking('CREATE_STAKE_PLAN_ERROR', {
        finalPlanId,
        stakePeriod,
        requestBody: req.body
      }, userTelegramId, req);
      
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid staking plan' 
      });
    }

    await connection.beginTransaction();

    // Check user balance and level
    const [users] = await connection.execute(
      'SELECT tokens, is_premium, level FROM users WHERE id = ?',
      [userId]
    );

    const user = (users as any)[0];
    const userTokens = Number(user?.tokens || 0);
    
    UserLogger.staking('BALANCE_CHECK', {
      userId,
      userTokens,
      rawTokens: user?.tokens,
      tokensType: typeof user?.tokens,
      requestedAmount: numAmount,
      hasSufficientBalance: userTokens >= numAmount
    }, userTelegramId, req);
    
    console.log(`User balance check: userTokens=${userTokens}, amount=${numAmount}, sufficient=${userTokens >= numAmount}`);
    
    if (!user || userTokens < numAmount) {
      console.log(`Insufficient balance: ${userTokens} < ${numAmount}`);
      
      UserLogger.staking('INSUFFICIENT_BALANCE_ERROR', {
        userId,
        userTokens,
        requestedAmount: numAmount,
        shortfall: numAmount - userTokens
      }, userTelegramId, req);
      
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: user ? `Insufficient balance. You have ${userTokens} tokens, need ${numAmount}` : 'User not found' 
      });
    }

    // Calculate APY based on period and premium status
    let baseApy = 0;
    const isPremium = user.is_premium;
    const userLevel = user.level || 1;
    
    // Get level bonus for APY
    const levelBonusData = getLevelBonus(userLevel);
    const apyBonusPercentage = levelBonusData.apyBonus;
    
    switch(stakePeriod) {
      case 3:
        baseApy = isPremium ? 55 : 45;
        break;
      case 6:
        baseApy = isPremium ? 120 : 85;
        break;
      case 12:
        baseApy = isPremium ? 490 : 300;
        break;
      default:
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'Invalid staking period' 
        });
    }
    
    // Apply level bonus to APY (additive, not multiplicative)
    // For example: base 45% + level 6 bonus 12% = 57% total APY
    const apy = baseApy + apyBonusPercentage;
    
    console.log(`[STAKING] User ${userId} level ${userLevel}: Base APY=${baseApy}%, Level bonus=${apyBonusPercentage}%, Total APY=${apy}%`);

    // Deduct tokens from user with verification
    UserLogger.staking('TOKEN_DEDUCTION_BEFORE', {
      userId,
      userTokensBefore: userTokens,
      deductionAmount: numAmount,
      expectedAfter: userTokens - numAmount
    }, userTelegramId, req);
    
    const [updateResult] = await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ? AND tokens >= ?',
      [numAmount, userId, numAmount]
    );
    
    // Verify the update affected exactly one row
    if ((updateResult as any).affectedRows !== 1) {
      UserLogger.staking('TOKEN_DEDUCTION_FAILED', {
        userId,
        userTokens,
        requestedAmount: numAmount,
        affectedRows: (updateResult as any).affectedRows
      }, userTelegramId, req);
      
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance - transaction failed'
      });
    }
    
    // Double-check the balance after deduction
    const [balanceCheck] = await connection.execute(
      'SELECT tokens FROM users WHERE id = ?',
      [userId]
    );
    const newBalance = Number((balanceCheck as any)[0]?.tokens || 0);
    
    UserLogger.staking('TOKEN_DEDUCTION_AFTER', {
      userId,
      newBalance,
      deductedAmount: numAmount,
      calculatedExpected: userTokens - numAmount,
      actualMatch: newBalance === (userTokens - numAmount)
    }, userTelegramId, req);

    // Only proceed if balance deduction was successful
    if (newBalance < 0) {
      UserLogger.staking('NEGATIVE_BALANCE_DETECTED', {
        userId,
        newBalance,
        originalBalance: userTokens,
        deductedAmount: numAmount
      }, userTelegramId, req);
      
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Transaction resulted in negative balance - stake cancelled'
      });
    }
    
    // Create stake
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + stakePeriod);

    UserLogger.staking('CREATING_STAKE_RECORD', {
      userId,
      finalPlanId,
      numAmount,
      stakePeriod,
      apy,
      startDate,
      endDate
    }, userTelegramId, req);

    await connection.execute(
      `INSERT INTO stakes (user_id, plan_id, amount, period_months, apy, start_date, end_date, expires_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, finalPlanId, numAmount, stakePeriod, apy, startDate, endDate, endDate]
    );

    await connection.commit();
    
    UserLogger.staking('CREATE_STAKE_SUCCESS', {
      userId,
      amount: numAmount,
      planId: finalPlanId,
      stakePeriod,
      apy,
      startDate,
      endDate
    }, userTelegramId, req);
    
    // Create notification after transaction commit
    try {
      await notificationService.create(
        userId,
        `🏦 Staking Started! ${numAmount.toLocaleString()} PZPNY staked for ${stakePeriod} months at ${apy}% APY`,
        'success'
      );
    } catch (error) {
      console.error('Failed to create notification:', error);
      UserLogger.warn('CREATE_STAKE_NOTIFICATION_FAILED', {
        error: error.message,
        userId
      }, userTelegramId, req);
      // Don't fail the stake if notification fails
    }

    res.json({
      success: true,
      data: {
        amount: numAmount,
        period_months: stakePeriod,
        apy,
        start_date: startDate,
        end_date: endDate
      }
    });
  } catch (error: any) {
    await connection.rollback();
    console.error('Error creating stake:', error);
    
    UserLogger.staking('CREATE_STAKE_ERROR', {
      error: error.message,
      stack: error.stack,
      userId,
      requestBody: req.body,
      errorCode: error.code,
      sqlState: error.sqlState
    }, userTelegramId, req);
    
    // Send more specific error message
    const errorMessage = error.code === 'ER_NO_SUCH_TABLE' 
      ? 'Database table missing'
      : error.code === 'ER_BAD_FIELD_ERROR'
      ? 'Database schema mismatch'
      : error.message?.includes('duplicate')
      ? 'Stake already exists'
      : 'Internal server error';
    
    res.status(500).json({ 
      success: false, 
      message: errorMessage,
      ...(process.env.NODE_ENV === 'development' && { 
        debug: {
          error: error.message,
          code: error.code
        }
      })
    });
  } finally {
    connection.release();
  }
}

export async function getUserStakes(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    const stakes = await executeQuery(
      `SELECT * FROM stakes 
       WHERE user_id = ? AND is_active = 1
       ORDER BY created_at DESC`,
      [userId]
    );

    // Calculate current rewards for each stake
    const activeStakes = stakes.map(stake => {
      const now = new Date();
      const startDate = new Date(stake.start_date);
      const endDate = new Date(stake.end_date);
      
      const totalDays = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const elapsedDays = Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const daysRemaining = Math.max(0, totalDays - elapsedDays);
      
      const dailyReward = (stake.amount * stake.apy / 100) / 365;
      const currentRewards = Math.floor(dailyReward * elapsedDays);
      
      // Calculate time left in seconds for frontend compatibility
      const timeLeftSeconds = daysRemaining * 24 * 60 * 60;
      
      return {
        id: stake.id,
        amount: stake.amount,
        planId: stake.period_months === 3 ? 1 : stake.period_months === 6 ? 2 : 3,
        apy: stake.apy,
        startDate: stake.start_date,
        endDate: stake.end_date,
        rewards: currentRewards,
        status: now >= endDate ? 'completed' : 'active',
        canClaim: now >= endDate,
        timeLeft: timeLeftSeconds,
        period: `${stake.period_months} Months`
      };
    });

    res.json(activeStakes);
  } catch (error) {
    console.error('Error getting stakes:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function claimRewards(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { stake_id } = req.body;

    if (!stake_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Stake ID required' 
      });
    }

    await connection.beginTransaction();

    // Get stake details
    const stakes = await connection.execute(
      `SELECT * FROM stakes 
       WHERE id = ? AND user_id = ? AND is_active = 1`,
      [stake_id, userId]
    );

    if ((stakes as any)[0].length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Active stake not found' 
      });
    }

    const stake = (stakes as any)[0][0];
    const now = new Date();
    const endDate = new Date(stake.end_date);

    if (now < endDate) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Stake period not completed' 
      });
    }

    // Calculate final rewards
    const totalRewards = Math.floor(stake.amount * stake.apy / 100 * stake.period_months / 12);
    const totalReturn = stake.amount + totalRewards;

    // Update user balance
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [totalReturn, userId]
    );

    // Mark stake as inactive
    await connection.execute(
      'UPDATE stakes SET is_active = 0 WHERE id = ?',
      [stake_id]
    );

    // Create notification using improved notification service
    await notificationService.create(
      userId,
      `🏦 Staking Complete! Received ${totalReturn.toLocaleString()} PZPNY (${stake.amount.toLocaleString()} principal + ${totalRewards.toLocaleString()} rewards)`,
      'success'
    );

    await connection.commit();

    res.json({
      success: true,
      data: {
        stake_amount: stake.amount,
        rewards_earned: totalRewards,
        total_received: totalReturn
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error claiming stake rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}

export async function getStakingPools(req: AuthRequest, res: Response) {
  try {
    // Get user level for APY bonus calculation
    const userId = req.user!.id;
    const users = await executeQuery(
      'SELECT level FROM users WHERE id = ?',
      [userId]
    );
    const userLevel = users[0]?.level || 1;
    
    // Get level bonus
    const levelBonusData = getLevelBonus(userLevel);
    const apyBonus = levelBonusData.apyBonus;
    
    const pools = [
      {
        id: 1,
        name: "3 Month Stake",
        duration_months: 3,
        regular_apy: 45,
        premium_apy: 55,
        regular_apy_with_bonus: 45 + apyBonus,
        premium_apy_with_bonus: 55 + apyBonus,
        level_bonus: apyBonus,
        minimum_stake: 1000,
        description: `Short term staking with ${45 + apyBonus}% APY (${55 + apyBonus}% for premium users)`
      },
      {
        id: 2,
        name: "6 Month Stake",
        duration_months: 6,
        regular_apy: 85,
        premium_apy: 120,
        regular_apy_with_bonus: 85 + apyBonus,
        premium_apy_with_bonus: 120 + apyBonus,
        level_bonus: apyBonus,
        minimum_stake: 1000,
        description: `Medium term staking with ${85 + apyBonus}% APY (${120 + apyBonus}% for premium users)`
      },
      {
        id: 3,
        name: "12 Month Stake",
        duration_months: 12,
        regular_apy: 300,
        premium_apy: 490,
        regular_apy_with_bonus: 300 + apyBonus,
        premium_apy_with_bonus: 490 + apyBonus,
        level_bonus: apyBonus,
        minimum_stake: 1000,
        description: `Long term staking with ${300 + apyBonus}% APY (${490 + apyBonus}% for premium users)`
      }
    ];

    res.json({
      success: true,
      data: pools,
      user_level: userLevel,
      level_bonus: apyBonus
    });
  } catch (error) {
    console.error('Error getting staking pools:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function getStakingStats(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    // Get user's data including token balance
    const users = await executeQuery(
      'SELECT tokens, is_premium FROM users WHERE id = ?',
      [userId]
    );
    
    const user = users[0];
    const isPremium = user?.is_premium || false;
    const availableBalance = user?.tokens || 0;
    
    // Get user's staking statistics
    const userStakeStats = await executeQuery(
      `SELECT 
        COALESCE(SUM(CASE WHEN is_active = 1 THEN amount ELSE 0 END), 0) as totalStaked,
        COALESCE(SUM(CASE WHEN is_active = 0 THEN 
          amount * apy / 100 * period_months / 12 
        ELSE 0 END), 0) as totalRewards,
        COUNT(CASE WHEN is_active = 1 THEN 1 END) as activeStakes,
        COUNT(CASE WHEN is_active = 0 THEN 1 END) as completedStakes
       FROM stakes
       WHERE user_id = ?`,
      [userId]
    );
    
    const userStats = userStakeStats[0];
    
    res.json({
      totalStaked: Number(userStats.totalStaked),
      totalRewards: Number(userStats.totalRewards),
      activeStakes: Number(userStats.activeStakes),
      completedStakes: Number(userStats.completedStakes),
      availableBalance: availableBalance
    });
  } catch (error) {
    console.error('Error getting staking stats:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function claimStakeReward(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { stakeId } = req.params;
    
    if (!stakeId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Stake ID required' 
      });
    }

    await connection.beginTransaction();

    // Get stake details
    const stakes = await connection.execute(
      `SELECT * FROM stakes 
       WHERE id = ? AND user_id = ? AND is_active = 1`,
      [stakeId, userId]
    );

    if ((stakes as any)[0].length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Active stake not found' 
      });
    }

    const stake = (stakes as any)[0][0];
    const now = new Date();
    const endDate = new Date(stake.end_date);

    if (now < endDate) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Stake period not completed' 
      });
    }

    // Calculate final rewards
    const totalRewards = Math.floor(stake.amount * stake.apy / 100 * stake.period_months / 12);
    const totalReturn = stake.amount + totalRewards;

    // Update user balance
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [totalReturn, userId]
    );

    // Mark stake as inactive
    await connection.execute(
      'UPDATE stakes SET is_active = 0 WHERE id = ?',
      [stakeId]
    );

    // Create notification using improved notification service
    await notificationService.create(
      userId,
      `🏦 Staking Complete! Received ${totalReturn.toLocaleString()} PZPNY (${stake.amount.toLocaleString()} principal + ${totalRewards.toLocaleString()} rewards)`,
      'success'
    );

    await connection.commit();

    res.json({
      success: true,
      data: {
        stake_amount: stake.amount,
        rewards_earned: totalRewards,
        total_received: totalReturn
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error claiming stake rewards:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    connection.release();
  }
}