import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { notificationService } from '../services/notificationService';

export async function getNotifications(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { unread_only = false, page = 1, limit = 50 } = req.query;
    
    console.log('getNotifications called for user:', userId, 'unread_only:', unread_only, 'page:', page, 'limit:', limit);
    
    const pageNum = parseInt(page as string) || 1;
    const limitNum = Math.min(parseInt(limit as string) || 50, 100);
    const unreadOnly = unread_only === 'true' || unread_only === '1';
    
    const result = await notificationService.getByUser(userId, pageNum, limitNum, unreadOnly);
    
    console.log('Found notifications:', result.notifications.length, 'total:', result.total);
    
    const formattedNotifications = result.notifications.map((notification: any) => ({
      id: notification.id,
      message: notification.message,
      type: notification.type || 'info',
      created_at: notification.created_at,
      is_read: Boolean(notification.is_read)
    }));
    
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    res.json({
      success: true,
      data: formattedNotifications,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages
      }
    });
  } catch (error) {
    console.error('Error in getNotifications for user', req.user?.id, ':', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function markAsRead(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const notificationId = parseInt(req.params.notificationId as string);
    
    if (!notificationId || isNaN(notificationId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid notification ID' 
      });
    }
    
    await notificationService.markAsRead(userId, notificationId);
    
    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('Error in markAsRead:', error);
    if (error.message === 'Notification not found or not authorized') {
      res.status(404).json({ success: false, message: error.message });
    } else {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }
}

export async function getUnreadCount(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    console.log('getUnreadCount called for user:', userId);
    
    const count = await notificationService.getUnreadCount(userId);
    console.log('getUnreadCount result for user', userId, ':', count);
    
    res.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    console.error('Error in getUnreadCount:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function markAllNotificationsRead(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    
    await notificationService.markAllAsRead(userId);
    
    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Error in markAllNotificationsRead:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function deleteNotification(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const notificationId = parseInt(req.params.notificationId as string);
    
    if (!notificationId || isNaN(notificationId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid notification ID' 
      });
    }
    
    await notificationService.deleteNotification(userId, notificationId);
    
    res.json({
      success: true,
      message: 'Notification deleted'
    });
  } catch (error) {
    console.error('Error in deleteNotification:', error);
    if (error.message === 'Notification not found') {
      res.status(404).json({ success: false, message: error.message });
    } else {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }
}

export async function clearOldNotifications(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.id;
    const { days = 30 } = req.query;
    
    const daysValue = Math.max(1, parseInt(days as string, 10) || 30);
    
    const deletedCount = await notificationService.clearOldNotifications(userId, daysValue);
    
    res.json({
      success: true,
      message: `Cleared ${deletedCount} notifications older than ${daysValue} days`
    });
  } catch (error) {
    console.error('Error in clearOldNotifications:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export async function createNotification(
  userId: number, 
  message: string, 
  type: 'success' | 'info' | 'warning' | 'error' = 'info'
) {
  try {
    return await notificationService.create(userId, message, type);
  } catch (error) {
    console.error('Error in createNotification wrapper:', error);
    return null;
  }
}

export async function createBulkNotifications(
  message: string, 
  type: 'success' | 'info' | 'warning' | 'error' = 'info',
  userIds?: number[]
) {
  try {
    return await notificationService.createBulkNotifications(message, type, userIds);
  } catch (error) {
    console.error('Error in createBulkNotifications wrapper:', error);
    throw error;
  }
}