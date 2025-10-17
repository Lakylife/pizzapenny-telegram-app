// hooks/useNotifications.ts
import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSocket } from './useSocket';
import { api } from '../utils/api';
import { useAuth } from './useAuth';
import toast from 'react-hot-toast';

export interface Notification {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
}

export const useNotifications = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { on, off, isConnected } = useSocket();
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch notifications
  const { 
    data: notifications = [],
    isLoading,
    refetch
  } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      try {
        const response = await api.get('/notifications');
        return response.data.data || [];
      } catch (error) {
        console.error('Error fetching notifications:', error);
        return [];
      }
    },
    enabled: !!user,
    staleTime: 0, // Never consider data stale - always fetch fresh
    gcTime: 0, // Don't cache the data
    refetchOnWindowFocus: true, // Refetch when window gets focus
  });

  // Fetch unread count
  const { data: unreadCountData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      try {
        const response = await api.get('/notifications/unread-count');
        return response.data.data?.count || 0;
      } catch (error) {
        console.error('Error fetching unread count:', error);
        return 0;
      }
    },
    enabled: !!user,
    staleTime: 0, // Never consider data stale - always fetch fresh
    gcTime: 0, // Don't cache the data
    refetchOnWindowFocus: true, // Refetch when window gets focus
  });

  // Update unread count when data changes
  useEffect(() => {
    if (unreadCountData !== undefined) {
      setUnreadCount(unreadCountData);
    }
  }, [unreadCountData]);

  // Handle socket notifications
  useEffect(() => {
    if (!isConnected) return;

    // Handler for new notifications
    const handleNewNotification = (notification: Notification) => {
      console.log('New notification received:', notification);
      
      // Update notifications cache
      queryClient.setQueryData(['notifications'], (oldData: Notification[] = []) => {
        // Add to beginning of array, avoiding duplicates
        const exists = oldData.some(n => n.id === notification.id);
        if (exists) return oldData;
        return [notification, ...oldData];
      });
      
      // Update unread count
      setUnreadCount(prev => prev + 1);
      
      // Show toast notification
      toast(notification.message, {
        icon: notification.type === 'success' ? '✅' : 
              notification.type === 'warning' ? '⚠️' : 
              notification.type === 'error' ? '❌' : 'ℹ️',
        duration: 5000,
      });
    };

    // Handler for unread count updates
    const handleUnreadCountUpdate = (count: number) => {
      console.log('Unread count updated:', count);
      setUnreadCount(count);
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    };

    // Subscribe to both old and new event names for backward compatibility
    on('notification:new', handleNewNotification);
    on('notification', handleNewNotification);
    on('notification:unreadCount', handleUnreadCountUpdate);
    on('unreadCount', handleUnreadCountUpdate);

    // Clean up on unmount
    return () => {
      off('notification:new', handleNewNotification);
      off('notification', handleNewNotification);
      off('notification:unreadCount', handleUnreadCountUpdate);
      off('unreadCount', handleUnreadCountUpdate);
    };
  }, [isConnected, on, off, queryClient]);

  // Mark notification as read
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: number) => {
      return api.post(`/notifications/${notificationId}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
  });

  // Mark all notifications as read
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return api.post('/notifications/mark-all-read');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      setUnreadCount(0);
    },
  });

  // Delete notification
  const deleteNotificationMutation = useMutation({
    mutationFn: async (notificationId: number) => {
      return api.delete(`/notifications/${notificationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Clean message content - sanitize HTML and handle system notifications
  const cleanMessage = useCallback((message: string | undefined | null): string => {
    if (!message || typeof message !== 'string') {
      return "System Notification";
    }
    
    // Truncate long messages
    if (message.length > 200) {
      message = message.substring(0, 200) + '...';
    }
    
    // Check if message contains HTML-like content
    if (message.includes('<html') || 
        message.includes('<!DOCTYPE') ||
        message.includes('<body') ||
        message.includes('<head') ||
        message.includes('<script') ||
        message.includes('<meta') ||
        message.includes('<style') ||
        message.includes('System notification #') ||
        (message.includes('<') && message.includes('>') && 
         (message.includes('/') || message.includes('=')))) {
      return "System Notification";
    }
    
    // Remove any remaining HTML tags
    message = message.replace(/<[^>]*>/g, '');
    
    return message.trim();
  }, []);

  return {
    notifications,
    unreadCount,
    isLoading,
    refetch,
    markAsRead: (id: number) => markAsReadMutation.mutate(id),
    markAllAsRead: () => markAllAsReadMutation.mutate(),
    deleteNotification: (id: number) => deleteNotificationMutation.mutate(id),
    cleanMessage
  };
};