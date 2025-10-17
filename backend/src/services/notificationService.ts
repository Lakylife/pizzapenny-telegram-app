import { getPool } from '../db';
import { io } from '../app';
import { redis } from './redisService';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
const retry = require('async-retry');

interface Notification {
  id: number;
  user_id: number;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  is_read: boolean;
  created_at: Date;
}

export const notificationService = {
  sanitizeMessage(message: string | undefined | null): string {
    if (!message || typeof message !== 'string') {
      return 'System Notification';
    }
    
    let sanitized = message.trim();
    
    if (!sanitized) {
      return 'System Notification';
    }
    
    const hasHtmlTags = /<[^>]+>/g.test(sanitized);
    const hasHtmlEntities = /&[a-zA-Z0-9#]+;/g.test(sanitized);
    
    if (hasHtmlTags) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }
    
    if (hasHtmlEntities) {
      sanitized = sanitized
        .replace(/&/g, '&')
        .replace(/</g, '<')
        .replace(/>/g, '>')
        .replace(/"/g, '"')
        .replace(/'/g, "'")
        .replace(/ /g, ' ');
    }
    
    sanitized = sanitized.trim();
    
    if (sanitized.length > 500) {
      sanitized = sanitized.substring(0, 497) + '...';
    }
    
    if (!sanitized || sanitized.length < 3) {
      return 'System Notification';
    }
    
    return sanitized;
  },

  async create(
    userId: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info'
  ): Promise<number | null> {
    // Wrap entire notification creation with timeout to prevent hanging
    return Promise.race([
      this._createNotificationInternal(userId, message, type),
      new Promise<null>((_, reject) => 
        setTimeout(() => reject(new Error('Notification creation timeout')), 10000)
      )
    ]).catch(error => {
      console.warn(`[NOTIFICATION CREATE] Failed for user ${userId}: ${error.message}`);
      return null; // Return null instead of throwing to prevent cascading failures
    });
  },

  async _createNotificationInternal(
    userId: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info'
  ): Promise<number | null> {
    console.log(`[NOTIFICATION CREATE] Starting notification creation for user ${userId}, message: "${message}", type: ${type}`);
    
    const sanitizedMessage = this.sanitizeMessage(message);
    const validType = ['success', 'info', 'warning', 'error'].includes(type) ? type : 'info';
    
    console.log(`[NOTIFICATION CREATE] Sanitized message: "${sanitizedMessage}", valid type: ${validType}`);
    
    const pool = await getPool();
    let connection;
    
    try {
      connection = await pool.getConnection();
      
      // Quick rate limiting check with shorter timeout
      const recentSimilar = await Promise.race([
        connection.execute(
          `SELECT COUNT(*) as count FROM notifications 
           WHERE user_id = ? AND message = ? 
           AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)`,
          [userId, sanitizedMessage]
        ),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Rate limit check timeout')), 5000)
        )
      ]);
      
      if ((recentSimilar[0] as any)[0]?.count >= 5) {
        console.log(`[NOTIFICATION RATE LIMIT] Skipping duplicate notification for user ${userId}`);
        return null;
      }
      
      // Skip cleanup during high-traffic periods to prevent locks
      // await this.cleanupOldNotifications(userId, connection);
      
      const query = `
        INSERT INTO notifications (user_id, type, message, title)
        VALUES (?, ?, ?, '')
      `;
      
      // Simplified retry with shorter timeouts
      const result = await retry(
        async () => {
          const [result] = await connection.execute(query, [userId, validType, sanitizedMessage]);
          return result;
        },
        {
          retries: 2, // Reduced retries
          factor: 1.5,
          minTimeout: 500, // Shorter timeouts
          maxTimeout: 2000,
          onRetry: (error) => {
            console.warn(`[NOTIFICATION CREATE] Retrying due to error: ${error.message}`);
          }
        }
      );
      
      const notificationId = (result as ResultSetHeader).insertId;
      console.log(`[NOTIFICATION CREATE] Database insert successful, notification ID: ${notificationId}`);
      
      const [rows] = await connection.execute(
        'SELECT * FROM notifications WHERE id = ?',
        [notificationId]
      );
      
      if ((rows as RowDataPacket[]).length > 0) {
        const notification = {
          id: rows[0].id,
          user_id: rows[0].user_id,
          message: rows[0].message,
          type: rows[0].type,
          is_read: Boolean(rows[0].is_read),
          created_at: new Date(rows[0].created_at)
        };
        
        setImmediate(() => {
          try {
            console.log(`[NOTIFICATION CREATE] Sending WebSocket notification to user-${userId}`);
            io.to(`user-${userId}`).emit('notification:new', notification);
            console.log(`[NOTIFICATION CREATE] WebSocket notification sent successfully`);
          } catch (socketError) {
            console.error(`[NOTIFICATION CREATE] Socket notification failed:`, socketError);
          }
        });
        
        setImmediate(async () => {
          try {
            console.log(`[NOTIFICATION CREATE] Updating unread count for user ${userId}`);
            await this.updateUnreadCount(userId);
            console.log(`[NOTIFICATION CREATE] Unread count updated successfully`);
          } catch (countError) {
            console.error(`[NOTIFICATION CREATE] Unread count update failed:`, countError);
          }
        });
      } else {
        console.error(`[NOTIFICATION CREATE] No notification found with ID ${notificationId} after insert`);
      }
      
      console.log(`[NOTIFICATION CREATE] Notification creation completed, returning ID: ${notificationId}`);
      return notificationId;
    } catch (error) {
      console.error('Error creating notification:', error);
      return null;
    } finally {
      connection.release();
    }
  },

  async createFull(
    userId: number,
    type: string,
    title: string,
    content: string, 
    data?: any
  ): Promise<number | null> {
    const combinedMessage = title && content && title !== content 
      ? `${title}: ${content}` 
      : content || title || "System Notification";
    
    return this.create(
      userId, 
      combinedMessage, 
      type as 'success' | 'info' | 'warning' | 'error'
    );
  },

  async getByUser(
    userId: number, 
    page: number = 1, 
    limit: number = 20, 
    unreadOnly: boolean = false
  ): Promise<any> {
    const userIdNum = parseInt(String(userId), 10);
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));
    const offset = (pageNum - 1) * limitNum;
    
    console.log('getByUser called with params:', { userIdNum, pageNum, limitNum, offset, unreadOnly });
    
    if (!userIdNum || userIdNum <= 0) {
      throw new Error(`Invalid userId: ${userId}`);
    }
    
    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      let baseQuery = 'SELECT * FROM notifications WHERE user_id = ?';
      let countQuery = 'SELECT COUNT(*) as total FROM notifications WHERE user_id = ?';
      
      const queryParams = [userIdNum];
      
      if (unreadOnly) {
        baseQuery += ' AND is_read = 0';
        countQuery += ' AND is_read = 0';
      }
      
      const finalQuery = `${baseQuery} ORDER BY created_at DESC LIMIT ${limitNum} OFFSET ${offset}`;
      
      console.log('Executing final query:', finalQuery);
      console.log('With params:', queryParams);
      
      const [rows] = await connection.execute(finalQuery, queryParams);
      const [countRows] = await connection.execute(countQuery, queryParams);

      const notifications = (rows as RowDataPacket[]).map((row: any) => ({
        id: row.id,
        user_id: row.user_id,
        message: row.message,
        type: row.type || 'info',
        is_read: Boolean(row.is_read),
        created_at: row.created_at
      }));

      const total = (countRows as any)[0].total;

      console.log('Query successful:', { notificationsCount: notifications.length, total });

      return {
        notifications,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      };
    } catch (error) {
      console.error('Error in getByUser:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async markAsRead(userId: number, notificationId: number): Promise<void> {
    const query = `
      UPDATE notifications
      SET is_read = 1
      WHERE id = ? AND user_id = ?
    `;

    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      const [result] = await connection.execute(query, [notificationId, userId]);
      if ((result as any).affectedRows === 0) {
        throw new Error('Notification not found or not authorized');
      }
      await this.updateUnreadCount(userId);
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async markAllAsRead(userId: number): Promise<void> {
    const query = `
      UPDATE notifications
      SET is_read = 1
      WHERE user_id = ? AND is_read = 0
    `;

    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      await connection.execute(query, [userId]);
      await this.updateUnreadCount(userId);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async deleteNotification(userId: number, notificationId: number): Promise<void> {
    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      const [result] = await connection.execute(
        'DELETE FROM notifications WHERE id = ? AND user_id = ?',
        [notificationId, userId]
      );
      
      if ((result as any).affectedRows === 0) {
        throw new Error('Notification not found');
      }
      
      await this.updateUnreadCount(userId);
    } catch (error) {
      console.error('Error deleting notification:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async clearOldNotifications(userId: number, days: number): Promise<number> {
    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      const [result] = await connection.execute(
        `DELETE FROM notifications 
         WHERE user_id = ? 
         AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
        [userId, days]
      );
      
      const deletedCount = (result as any).affectedRows;
      await this.updateUnreadCount(userId);
      return deletedCount;
    } catch (error) {
      console.error('Error clearing old notifications:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async getUnreadCount(userId: number): Promise<number> {
    const cacheKey = `unread_notifications_${userId}`;
    
    try {
      const cached = await redis.get(cacheKey);
      if (cached !== null) {
        return parseInt(cached, 10);
      }
    } catch (cacheError) {
      console.warn('Redis cache error:', cacheError);
    }

    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      const [rows] = await connection.execute(
        'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
        [userId]
      );

      const count = (rows as any)[0].count;
      
      try {
        await redis.setex(cacheKey, 300, count.toString());
      } catch (cacheError) {
        console.warn('Redis cache set error:', cacheError);
      }
      
      return count;
    } catch (error) {
      console.error('Error getting unread notifications count:', error);
      throw error;
    } finally {
      connection.release();
    }
  },

  async updateUnreadCount(userId: number): Promise<void> {
    const cacheKey = `unread_notifications_${userId}`;
    
    try {
      await redis.del(cacheKey);
    } catch (cacheError) {
      console.warn('Redis cache delete error:', cacheError);
    }
    
    const count = await this.getUnreadCount(userId);
    
    try {
      io.to(`user-${userId}`).emit('notification:unreadCount', count);
      io.to(`user-${userId}`).emit('unreadCount', count);
    } catch (socketError) {
      console.warn('Socket emit error:', socketError);
    }
  },

  async createBulkNotifications(
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info',
    userIds?: number[]
  ): Promise<void> {
    const sanitizedMessage = this.sanitizeMessage(message);
    const validType = ['success', 'info', 'warning', 'error'].includes(type) ? type : 'info';
    
    if (!userIds || userIds.length === 0) {
      const pool = await getPool();
      const connection = await pool.getConnection();
      try {
        const [users] = await connection.execute('SELECT id FROM users WHERE id IS NOT NULL');
        userIds = (users as any[]).map(user => user.id);
      } finally {
        connection.release();
      }
    }
    
    if (!userIds || userIds.length === 0) {
      return;
    }
    
    const pool = await getPool();
    const conn = await pool.getConnection();
    
    try {
      await conn.beginTransaction();

      const batchSize = 50; // Sníženo z 100
      for (let i = 0; i < userIds.length; i += batchSize) {
        const batch = userIds.slice(i, i + batchSize);
        
        if (batch.length > 0) {
          const placeholders = batch.map(() => '(?, ?, ?, ?)').join(', ');
          const values = batch.flatMap(userId => [userId, validType, sanitizedMessage, '']);
          
          const bulkQuery = `
            INSERT INTO notifications (user_id, type, message, title)
            VALUES ${placeholders}
          `;
          
          await conn.execute(bulkQuery, values);
        }
        // Pauza mezi dávkami pro snížení zátěže
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      await conn.commit();
      
      setImmediate(() => {
        userIds!.forEach(userId => {
          const notification = {
            user_id: userId,
            message: sanitizedMessage,
            type: validType,
            is_read: false,
            created_at: new Date()
          };
          
          try {
            io.to(`user-${userId}`).emit('notification:new', notification);
          } catch (socketError) {
            console.warn(`Socket notification failed for user ${userId}:`, socketError);
          }
        });
      });
      
      setImmediate(async () => {
        for (const userId of userIds!) {
          try {
            await this.updateUnreadCount(userId);
          } catch (countError) {
            console.warn(`Unread count update failed for user ${userId}:`, countError);
          }
        }
      });
    } catch (error) {
      await conn.rollback();
      console.error('Error in createBulkNotifications:', error);
      throw error;
    } finally {
      conn.release();
    }
  },

  async cleanupOldNotifications(userId: number, connection?: any): Promise<void> {
    const conn = connection || await (await getPool()).getConnection();
    const shouldRelease = !connection;
    
    try {
      // Optimalizovaný dotaz: uchováváme posledních 20 notifikací nebo novější než 7 dní
      const cleanupQuery = `
        DELETE FROM notifications
        WHERE user_id = ?
        AND (
          created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
          OR id NOT IN (
            SELECT id FROM (
              SELECT id FROM notifications
              WHERE user_id = ?
              ORDER BY created_at DESC
              LIMIT 20
            ) recent
          )
        )
      `;
      
      const [result] = await conn.execute(cleanupQuery, [userId, userId]);
      if ((result as any).affectedRows > 0) {
        console.log(`[CLEANUP] Removed ${(result as any).affectedRows} old notifications for user ${userId}`);
      }
    } catch (error) {
      console.error('Error cleaning up old notifications:', error);
    } finally {
      if (shouldRelease && conn) {
        conn.release();
      }
    }
  },

  async cleanup(days: number = 30): Promise<number> {
    const query = `
      DELETE FROM notifications
      WHERE is_read = 1
      AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
    `;

    const pool = await getPool();
    const connection = await pool.getConnection();
    
    try {
      const [result] = await connection.execute(query, [days]);
      return (result as ResultSetHeader).affectedRows;
    } catch (error) {
      console.error('Error cleaning up old notifications:', error);
      throw error;
    } finally {
      connection.release();
    }
  }
};