import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as notificationsController from '../controllers/notificationsController';

const router = Router();

router.get('/', authenticateToken, notificationsController.getNotifications);
router.get('/unread-count', authenticateToken, notificationsController.getUnreadCount);
router.post('/:notificationId/read', authenticateToken, notificationsController.markAsRead);
router.post('/mark-all-read', authenticateToken, notificationsController.markAllNotificationsRead);
router.delete('/:notificationId', authenticateToken, notificationsController.deleteNotification);
router.post('/clear-old', authenticateToken, notificationsController.clearOldNotifications);

export default router;