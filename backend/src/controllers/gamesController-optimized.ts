// backend/controllers/gamesController-optimized.ts
// Optimized version focusing on Pizza Game stability

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { executeQuery, getConnection } from '../config/database';

// Simplified endPizzaGame function
export async function endPizzaGameOptimized(req: AuthRequest, res: Response) {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { session_id, score = 0, pizzas_collected = 0 } = req.body;
    
    console.log(`[PIZZA END] User ${userId}, Session ${session_id}, Score ${score}, Pizzas ${pizzas_collected}`);
    
    // Validate input
    if (!session_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Session ID required' 
      });
    }
    
    await connection.beginTransaction();
    
    // Check session exists and belongs to user
    const [sessions] = await connection.execute(
      `SELECT id, user_id, created_at, completed_at 
       FROM game_sessions 
       WHERE id = ? AND user_id = ?`,
      [session_id, userId]
    );
    
    if (!sessions[0]) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Session not found' 
      });
    }
    
    const session = sessions[0];
    
    // If already completed, return success
    if (session.completed_at) {
      await connection.rollback();
      return res.json({
        success: true,
        data: {
          score: 0,
          tokens_earned: 0,
          pizzas_collected: 0,
          already_completed: true
        }
      });
    }
    
    // Calculate rewards
    const tokensEarned = Math.max(0, Math.floor(pizzas_collected));
    const duration = Math.floor((Date.now() - new Date(session.created_at).getTime()) / 1000);
    
    // Update session
    await connection.execute(
      `UPDATE game_sessions 
       SET score = ?, tokens_earned = ?, pizzas_collected = ?, 
           duration_seconds = ?, completed_at = NOW() 
       WHERE id = ?`,
      [score, tokensEarned, pizzas_collected, duration, session_id]
    );
    
    // Update user tokens
    if (tokensEarned > 0) {
      await connection.execute(
        'UPDATE users SET tokens = tokens + ? WHERE id = ?',
        [tokensEarned, userId]
      );
    }
    
    await connection.commit();
    
    console.log(`[PIZZA END] Success - Tokens: ${tokensEarned}`);
    
    res.json({
      success: true,
      data: {
        score,
        tokens_earned: tokensEarned,
        pizzas_collected,
        duration_seconds: duration
      }
    });
    
  } catch (error) {
    await connection.rollback();
    console.error('[PIZZA END] Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  } finally {
    connection.release();
  }
}