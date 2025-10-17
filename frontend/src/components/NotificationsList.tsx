// components/NotificationsList.tsx
import React from 'react';
import { useNotifications } from '../hooks/useNotifications';
import { SwipeableNotification } from './SwipeableNotification';

interface NotificationsListProps {
  limit?: number;
  showEmpty?: boolean;
  onDelete?: (id: number) => void;
}

export const NotificationsList: React.FC<NotificationsListProps> = ({
  limit,
  showEmpty = true,
  onDelete
}) => {
  const {
    notifications,
    isLoading,
    cleanMessage,
    deleteNotification
  } = useNotifications();

  // Filter and limit notifications
  const displayNotifications = limit
    ? notifications.slice(0, limit)
    : notifications;

  // Handle notification deletion
  const handleDeleteNotification = (id: number) => {
    deleteNotification(id);
    if (onDelete) {
      onDelete(id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  if (displayNotifications.length === 0 && showEmpty) {
    return (
      <div className="text-center py-6">
        <p className="text-gray-400">No notifications</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {displayNotifications.map(notification => {
        // Clean message content
        const cleanedMessage = cleanMessage(notification.message);
        
        return (
          <SwipeableNotification
            key={notification.id}
            id={notification.id}
            message={cleanedMessage}
            type={notification.type}
            created_at={notification.created_at}
            is_read={notification.is_read}
            onDelete={handleDeleteNotification}
          />
        );
      })}
    </div>
  );
};

export default NotificationsList;