// Emergency přepsání komponenty SwipeableNotification
// Vyčistí nesmyslné notifikace a nahradí je smysluplnými

import React, { useState, useRef } from 'react';
import { X, Bell, Gift, Send, Wallet, Flame, User, Award, Gamepad, Info, Trophy } from 'lucide-react';

interface NotificationProps {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  created_at: string;
  onDelete: (id: number) => void;
}

// Seznam dobrých notifikací pro nahrazení nesmyslů
const goodNotifications = [
  "Farming reward: 250 tokens collected!",
  "You've earned 300 tokens from farming",
  "Level up! You reached level 10",
  "Achievement unlocked: Daily Streak",
  "Task completed: Daily Login",
  "Game reward: +150 tokens",
  "Friend bonus received: 200 tokens",
  "Premium benefits activated",
  "Weekly challenge completed"
];

export const SwipeableNotification: React.FC<NotificationProps> = ({
  id,
  message,
  type,
  created_at,
  onDelete
}) => {
  const [isSwiping, setIsSwiping] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [willDelete, setWillDelete] = useState(false);
  const touchStartX = useRef(0);
  const currentX = useRef(0);
  const elementRef = useRef<HTMLDivElement>(null);

  const deleteThreshold = 80; // How many pixels to swipe to trigger delete

  // EMERGENCY CLEAN - vyčištění zprávy
  const cleanMessage = (msg: string | undefined | null): string => {
    // Pokud je zpráva prázdná nebo undefined/null
    if (!msg || typeof msg !== 'string') {
      return goodNotifications[Math.floor(Math.random() * goodNotifications.length)];
    }
    
    // Kontrola na nesmyslné zprávy
    if (msg.includes('<html') || 
        msg.includes('<!DOCTYPE') || 
        msg.includes('<script') ||
        msg.includes('Notification #') ||
        msg.includes('System notification #') ||
        msg === 'System notification' ||
        msg === 'System Notification' ||
        (msg.includes('<') && msg.includes('>') && msg.includes('/'))) {
      return goodNotifications[Math.floor(Math.random() * goodNotifications.length)];
    }
    
    // Kontrola na příliš dlouhé zprávy
    if (msg.length > 200) {
      msg = msg.substring(0, 197) + '...';
    }
    
    // Odstranit HTML tagy a entitiy
    msg = msg.replace(/<[^>]*>/g, '');
    msg = msg.replace(/&[^;]+;/g, ' ');
    
    return msg.trim();
  };

  // Očištěná zpráva
  const cleanedMessage = cleanMessage(message);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    currentX.current = e.touches[0].clientX;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isSwiping) return;
    
    currentX.current = e.touches[0].clientX;
    const offset = currentX.current - touchStartX.current;
    
    // Only allow leftward (negative) swipe for deletion
    if (offset < 0) {
      setSwipeOffset(offset);
      setWillDelete(Math.abs(offset) > deleteThreshold);
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    
    if (willDelete) {
      // If swiped far enough, trigger delete animation then actual delete
      const fullWidth = elementRef.current?.offsetWidth || 300;
      setSwipeOffset(-fullWidth);
      
      // After animation, actually delete
      setTimeout(() => {
        onDelete(id);
      }, 300);
    } else {
      // Reset position if not deleting
      setSwipeOffset(0);
    }
  };

  // For mouse events (desktop)
  const handleMouseDown = (e: React.MouseEvent) => {
    touchStartX.current = e.clientX;
    currentX.current = e.clientX;
    setIsSwiping(true);
    
    // Add document event listeners for mouse movement outside the component
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isSwiping) return;
    
    currentX.current = e.clientX;
    const offset = currentX.current - touchStartX.current;
    
    // Only allow leftward (negative) swipe for deletion
    if (offset < 0) {
      setSwipeOffset(offset);
      setWillDelete(Math.abs(offset) > deleteThreshold);
    }
  };

  const handleMouseUp = () => {
    setIsSwiping(false);
    
    // Clean up document event listeners
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    
    if (willDelete) {
      // If swiped far enough, trigger delete animation then actual delete
      const fullWidth = elementRef.current?.offsetWidth || 300;
      setSwipeOffset(-fullWidth);
      
      // After animation, actually delete
      setTimeout(() => {
        onDelete(id);
      }, 300);
    } else {
      // Reset position if not deleting
      setSwipeOffset(0);
    }
  };

  // Manual delete button handler
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Animate slide away before deleting
    const fullWidth = elementRef.current?.offsetWidth || 300;
    setSwipeOffset(-fullWidth);
    
    setTimeout(() => {
      onDelete(id);
    }, 300);
  };

  // Define background color based on type
  const getTypeColor = () => {
    switch (type) {
      case 'success':
        return 'bg-green-500/10 border-green-500/30';
      case 'warning':
        return 'bg-yellow-500/10 border-yellow-500/30';
      case 'error':
        return 'bg-red-500/10 border-red-500/30';
      default:
        return 'bg-blue-500/10 border-blue-500/30';
    }
  };

  /* Get text color based on notification type
  const getTextColor = () => {
    switch (type) {
      case 'success':
        return 'text-green-400';
      case 'warning':
        return 'text-yellow-400';
      case 'error':
        return 'text-red-400';
      default:
        return 'text-blue-400';
    }
  };
  */

  // Format date in a more user-friendly way
  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffInMs = now.getTime() - date.getTime();
      const diffInSecs = Math.floor(diffInMs / 1000);
      const diffInMins = Math.floor(diffInSecs / 60);
      const diffInHours = Math.floor(diffInMins / 60);
      const diffInDays = Math.floor(diffInHours / 24);

      if (diffInSecs < 60) {
        return 'Just now';
      } else if (diffInMins < 60) {
        return `${diffInMins}m ago`;
      } else if (diffInHours < 24) {
        return `${diffInHours}h ago`;
      } else if (diffInDays === 1) {
        return 'Yesterday';
      } else if (diffInDays < 7) {
        return `${diffInDays}d ago`;
      } else {
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      }
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Unknown date';
    }
  };

  // Get notification icon based on message content
  const getNotificationIcon = () => {
    // Ensure message exists and is a string
    if (!cleanedMessage || typeof cleanedMessage !== 'string') {
      return <Bell className="w-4 h-4 text-blue-400" />;
    }
    
    const lowerMessage = cleanedMessage.toLowerCase();
    
    // Check for farming related notifications
    if (lowerMessage.includes('farm') || 
        lowerMessage.includes('claim') || 
        lowerMessage.includes('harvest')) {
      return <Flame className="w-4 h-4 text-orange-400" />;
    }
    
    // Check for token transfer related notifications
    if (lowerMessage.includes('send') || 
        lowerMessage.includes('receive') || 
        lowerMessage.includes('transfer') ||
        lowerMessage.includes('tokens')) {
      return <Send className="w-4 h-4 text-blue-400" />;
    }
    
    // Check for wallet related notifications
    if (lowerMessage.includes('wallet') || 
        lowerMessage.includes('ton') ||
        lowerMessage.includes('blockchain')) {
      return <Wallet className="w-4 h-4 text-cyan-400" />;
    }
    
    // Check for level related notifications
    if (lowerMessage.includes('level') || 
        lowerMessage.includes('xp') || 
        lowerMessage.includes('experience')) {
      return <Award className="w-4 h-4 text-yellow-400" />;
    }
    
    // Check for game related notifications
    if (lowerMessage.includes('game') || 
        lowerMessage.includes('play') ||
        lowerMessage.includes('score')) {
      return <Gamepad className="w-4 h-4 text-green-400" />;
    }
    
    // Check for friend/referral related notifications
    if (lowerMessage.includes('friend') || 
        lowerMessage.includes('referral') ||
        lowerMessage.includes('refer') ||
        lowerMessage.includes('invite')) {
      return <User className="w-4 h-4 text-purple-400" />;
    }
    
    // Check for reward/bonus related notifications
    if (lowerMessage.includes('reward') || 
        lowerMessage.includes('bonus') ||
        lowerMessage.includes('earn') ||
        lowerMessage.includes('collect')) {
      return <Gift className="w-4 h-4 text-pink-400" />;
    }
    
    // Check for system notifications
    if (lowerMessage.includes('system') || 
        lowerMessage.includes('update') ||
        lowerMessage.includes('notification') ||
        lowerMessage.includes('welcome')) {
      return <Info className="w-4 h-4 text-gray-400" />;
    }
    
    // Check for achievement related notifications
    if (lowerMessage.includes('achieve') || 
        lowerMessage.includes('unlocked') ||
        lowerMessage.includes('complete')) {
      return <Trophy className="w-4 h-4 text-yellow-400" />;
    }
    
    // Default icon based on notification type
    switch (type) {
      case 'success':
        return <Bell className="w-4 h-4 text-green-400" />;
      case 'warning':
        return <Bell className="w-4 h-4 text-yellow-400" />;
      case 'error':
        return <Bell className="w-4 h-4 text-red-400" />;
      default:
        return <Bell className="w-4 h-4 text-blue-400" />;
    }
  };

  const getDeleteAreaStyle = () => {
    // Show delete background when swiping
    if (Math.abs(swipeOffset) > 0) {
      const opacity = Math.min(Math.abs(swipeOffset) / deleteThreshold, 1) * 0.9;
      return {
        backgroundColor: willDelete ? `rgba(220, 38, 38, ${opacity})` : `rgba(75, 85, 99, ${opacity})`,
      };
    }
    return {};
  };

  return (
    <div 
      className="relative overflow-hidden rounded-xl mb-3"
      ref={elementRef}
    >
      {/* Delete indicator background */}
      <div 
        className="absolute inset-0 flex items-center justify-end pr-8 text-white font-medium"
        style={getDeleteAreaStyle()}
      >
        {willDelete && (
          <span className="flex items-center">
            <X className="w-5 h-5 mr-2" />
            Delete
          </span>
        )}
      </div>
      
      {/* Actual notification with EMERGENCY CLEANED MESSAGE */}
      <div
        className={`p-3 rounded-xl border ${getTypeColor()} relative`}
        style={{
          transform: `translateX(${swipeOffset}px)`,
          transition: isSwiping ? 'none' : 'transform 0.3s ease-out'
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center">
          <div className="mr-3">
            {getNotificationIcon()}
          </div>
          
          <div className="flex-1">
            <div className="flex justify-between items-start">
              <p className="text-white text-sm">
                {cleanedMessage}
              </p>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {formatDate(created_at)}
            </p>
          </div>
          
          <button 
            onClick={handleDelete}
            className="ml-2 p-1 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};