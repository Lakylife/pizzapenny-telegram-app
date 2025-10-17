// backend/src/websocket/handlers.ts
import { Server, Socket } from 'socket.io';
import { getPool } from '../db';
import { redis } from '../services/redisService';
import { farmingService } from '../services/farmingService';
import { notificationService } from '../services/notificationService';
import { verifyToken } from '../middleware/auth';

interface AuthenticatedSocket extends Socket {
  userId?: number;
  isAuthenticated?: boolean;
}

export const setupWebSocketHandlers = (io: Server) => {
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyToken(token);
      if (!decoded) {
        return next(new Error('Invalid token'));
      }

      socket.userId = decoded.userId;
      socket.isAuthenticated = true;
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    if (!socket.userId) return;

    console.log(`User ${socket.userId} connected`);

    // Join user's personal room using consistent format
    socket.join(`user-${socket.userId}`);

    // Join global rooms
    socket.join('global_updates');
    socket.join('leaderboard_updates');

    // Handle farming updates
    socket.on('farming:start', async () => {
      try {
        await farmingService.startFarming(socket.userId!);
        socket.emit('farming:started', { success: true });
      } catch (error) {
        socket.emit('farming:error', { error: 'Failed to start farming' });
      }
    });

    socket.on('farming:claim', async () => {
      try {
        const earned = await farmingService.claimEarnings(socket.userId!);
        socket.emit('farming:claimed', { earned });
        
        // Notify other devices
        socket.to(`user-${socket.userId}`).emit('farming:updated', {
          action: 'claimed',
          earned
        });
      } catch (error) {
        socket.emit('farming:error', { error: 'Failed to claim earnings' });
      }
    });

    // Handle live earnings updates
    const earningsInterval = setInterval(async () => {
      try {
        const earnings = await farmingService.calculateEarnings(socket.userId!);
        socket.emit('farming:earnings', { current: earnings });
      } catch (error) {
        console.error('Error calculating earnings:', error);
      }
    }, 5000); // Update every 5 seconds

    // Handle friend requests
    socket.on('friends:invite', async (data: { friendId: number }) => {
      try {
        const inviteQuery = `
          INSERT INTO friend_requests (sender_id, receiver_id, status)
          VALUES (?, ?, 'PENDING')
        `;
        
        const pool = await getPool();
        await pool.execute(inviteQuery, [socket.userId, data.friendId]);
        
        // Notify the friend
        io.to(`user-${data.friendId}`).emit('friends:request', {
          from: socket.userId,
          timestamp: new Date()
        });
        
        socket.emit('friends:invited', { success: true });
      } catch (error) {
        socket.emit('friends:error', { error: 'Failed to send invite' });
      }
    });

    socket.on('friends:accept', async (data: { requestId: number }) => {
      try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          
          // Update request status
          await conn.execute(
            'UPDATE friend_requests SET status = "ACCEPTED" WHERE id = ?',
            [data.requestId]
          );
          
          // Get request details
          const [requests] = await conn.execute(
            'SELECT * FROM friend_requests WHERE id = ?',
            [data.requestId]
          );
          
          if (requests.length > 0) {
            const request = (requests as any)[0];
            
            // Add friends relationship
            await conn.execute(
              'INSERT INTO friends (user_id, friend_id) VALUES (?, ?), (?, ?)',
              [request.sender_id, request.receiver_id, request.receiver_id, request.sender_id]
            );
            
            await conn.commit();
            
            // Notify both users
            io.to(`user-${request.sender_id}`).emit('friends:accepted', {
              friendId: request.receiver_id
            });
            
            socket.emit('friends:accepted', {
              friendId: request.sender_id
            });
          }
        } catch (error) {
          await conn.rollback();
          throw error;
        } finally {
          conn.release();
        }
      } catch (error) {
        socket.emit('friends:error', { error: 'Failed to accept request' });
      }
    });

    // Handle game updates
    socket.on('game:score', async (data: { gameId: number, score: number }) => {
      try {
        // Save score
        const pool = await getPool();
        await pool.execute(
          'INSERT INTO game_scores (user_id, game_id, score) VALUES (?, ?, ?)',
          [socket.userId, data.gameId, data.score]
        );
        
        // Update leaderboard
        const pool2 = await getPool();
        const [rankings] = await pool2.execute(
          `SELECT u.id, u.username, u.avatar_url, MAX(gs.score) as high_score
           FROM users u
           JOIN game_scores gs ON u.id = gs.user_id
           WHERE gs.game_id = ?
           GROUP BY u.id
           ORDER BY high_score DESC
           LIMIT 10`,
          [data.gameId]
        );
        
        // Broadcast leaderboard update
        io.to('leaderboard_updates').emit('leaderboard:updated', {
          gameId: data.gameId,
          rankings
        });
        
        socket.emit('game:score_saved', { success: true });
      } catch (error) {
        socket.emit('game:error', { error: 'Failed to save score' });
      }
    });

    // Handle presence updates
    socket.on('presence:status', async (data: { status: string }) => {
      try {
        await redis.setex(`user_presence_${socket.userId}`, 300, data.status);
        
        // Get user's friends
        const pool = await getPool();
        const [friends] = await pool.execute(
          'SELECT friend_id FROM friends WHERE user_id = ?',
          [socket.userId]
        );
        
        // Notify friends of status change
        for (const friend of friends) {
          io.to(`user-${friend.friend_id}`).emit('presence:update', {
            userId: socket.userId,
            status: data.status
          });
        }
      } catch (error) {
        console.error('Error updating presence:', error);
      }
    });

    // Handle chat messages
    socket.on('chat:message', async (data: { roomId: string, message: string }) => {
      try {
        // Save message (implement chat storage)
        const messageData = {
          userId: socket.userId,
          roomId: data.roomId,
          message: data.message,
          timestamp: new Date()
        };
        
        // Broadcast to room
        io.to(data.roomId).emit('chat:new_message', messageData);
      } catch (error) {
        socket.emit('chat:error', { error: 'Failed to send message' });
      }
    });

    // Handle notifications
    socket.on('notifications:mark_read', async (data: { notificationId: number }) => {
      try {
        await notificationService.markAsRead(socket.userId!, data.notificationId);
        socket.emit('notifications:marked', { success: true });
      } catch (error) {
        socket.emit('notifications:error', { error: 'Failed to mark as read' });
      }
    });

    socket.on('notifications:mark_all_read', async () => {
      try {
        await notificationService.markAllAsRead(socket.userId!);
        socket.emit('notifications:all_marked', { success: true });
      } catch (error) {
        socket.emit('notifications:error', { error: 'Failed to mark all as read' });
      }
    });

    // Handle disconnection
    socket.on('disconnect', async () => {
      clearInterval(earningsInterval);
      
      // Update last seen
      const pool = await getPool();
      await pool.execute(
        'UPDATE users SET last_sync_at = NOW() WHERE id = ?',
        [socket.userId]
      );
      
      // Update presence
      await redis.del(`user_presence_${socket.userId}`);
      
      // Notify friends of offline status
      const pool2 = await getPool();
      const [friends] = await pool2.execute(
        'SELECT friend_id FROM friends WHERE user_id = ?',
        [socket.userId]
      );
      
      for (const friend of friends) {
        io.to(`user-${friend.friend_id}`).emit('presence:update', {
          userId: socket.userId,
          status: 'offline'
        });
      }
      
      console.log(`User ${socket.userId} disconnected`);
    });
  });

  // Broadcast system events - temporarily disabled to reduce DB load
  setInterval(async () => {
    try {
      // Skip stats broadcasting to reduce database load
      console.log('Stats broadcasting temporarily disabled to reduce DB load');
      return;
      
      // Broadcast global stats (disabled)
      // const pool = await getPool();
      // const [statsRows] = await pool.execute(
      //   `SELECT 
      //     COUNT(DISTINCT id) as total_users,
      //     COUNT(DISTINCT CASE WHEN last_sync_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE) THEN id END) as active_users,
      //     SUM(tokens) as total_balance
      //    FROM users`
      // );
      // 
      // if (statsRows.length > 0) {
      //   io.to('global_updates').emit('stats:global', statsRows[0]);
      // }
    } catch (error) {
      console.error('Error broadcasting stats:', error);
    }
  }, 30000); // Every 30 seconds
};