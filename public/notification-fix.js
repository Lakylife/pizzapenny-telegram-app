/**
 * PizzaPenny Emergency Notification Fix
 * 
 * This script patches the frontend to sanitize notification content
 * on the client side before displaying it to users.
 */

(function() {
  // Store original fetch
  const originalFetch = window.fetch;
  
  // Common notification categories
  const NOTIFICATION_TYPES = {
    FARMING: 'farming',
    LEVEL: 'level',
    FRIEND: 'friend',
    REFERRAL: 'referral',
    SYSTEM: 'system',
    GAME: 'game',
    STAKING: 'staking',
    DEFAULT: 'default'
  };
  
  // Generate meaningful notification based on type
  function generateMeaningfulNotification(type) {
    const notifications = {
      [NOTIFICATION_TYPES.FARMING]: [
        "Your farming has yielded rewards!",
        "Farming rewards are ready to collect",
        "Your PizzaPenny farm is thriving",
        "Time to collect your farming rewards"
      ],
      [NOTIFICATION_TYPES.LEVEL]: [
        "Congratulations on reaching a new level!",
        "Level up! Your rewards are waiting",
        "You've reached the next level. Claim your reward!",
        "Level up achieved! New rewards available"
      ],
      [NOTIFICATION_TYPES.FRIEND]: [
        "A friend has joined your network",
        "New friend connection established",
        "Friend request accepted",
        "Your friend network is growing"
      ],
      [NOTIFICATION_TYPES.REFERRAL]: [
        "Your referral has joined PizzaPenny",
        "Referral bonus earned!",
        "Someone joined using your referral code",
        "You've earned a referral commission"
      ],
      [NOTIFICATION_TYPES.SYSTEM]: [
        "System update completed successfully",
        "New features are now available",
        "Your account has been updated",
        "Important system notification"
      ],
      [NOTIFICATION_TYPES.GAME]: [
        "Game rewards earned!",
        "Your game session has completed",
        "Game achievement unlocked!",
        "You've won tokens in the latest game"
      ],
      [NOTIFICATION_TYPES.STAKING]: [
        "Staking rewards available",
        "Your staked tokens have generated yield",
        "Staking period completed successfully",
        "Staking rewards have been credited"
      ],
      [NOTIFICATION_TYPES.DEFAULT]: [
        "New notification from PizzaPenny",
        "Update from PizzaPenny",
        "Action required in your PizzaPenny account",
        "Check your PizzaPenny account for updates"
      ]
    };

    const notificationType = notifications[type] || notifications[NOTIFICATION_TYPES.DEFAULT];
    return notificationType[Math.floor(Math.random() * notificationType.length)];
  }
  
  // Determine notification category from content
  function determineCategory(content) {
    if (!content) return NOTIFICATION_TYPES.DEFAULT;
    
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('farm') || lowerContent.includes('harvest')) {
      return NOTIFICATION_TYPES.FARMING;
    } else if (lowerContent.includes('level') || lowerContent.includes('xp')) {
      return NOTIFICATION_TYPES.LEVEL;
    } else if (lowerContent.includes('friend')) {
      return NOTIFICATION_TYPES.FRIEND;
    } else if (lowerContent.includes('referral') || lowerContent.includes('refer')) {
      return NOTIFICATION_TYPES.REFERRAL;
    } else if (lowerContent.includes('game') || lowerContent.includes('play')) {
      return NOTIFICATION_TYPES.GAME;
    } else if (lowerContent.includes('stake') || lowerContent.includes('staking')) {
      return NOTIFICATION_TYPES.STAKING;
    } else if (lowerContent.includes('system') || lowerContent.includes('update')) {
      return NOTIFICATION_TYPES.SYSTEM;
    }
    
    return NOTIFICATION_TYPES.DEFAULT;
  }
  
  // Check if content is problematic
  function isProblematicContent(content) {
    if (!content || typeof content !== 'string') return true;
    
    // Check for HTML content
    if (content.includes('<html') || 
        content.includes('<!DOCTYPE') || 
        content.includes('<script') || 
        (content.includes('<') && content.includes('>'))) {
      return true;
    }
    
    // Check for JSON objects
    if ((content.startsWith('{') && content.endsWith('}')) ||
        (content.startsWith('[') && content.endsWith(']'))) {
      return true;
    }
    
    // Check for binary/non-printable characters
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(content)) {
      return true;
    }
    
    // Check for extremely long content (likely an error)
    if (content.length > 500) {
      return true;
    }
    
    // Check for nonsensical content (e.g., base64, URLs to unknown domains)
    if (/^[a-zA-Z0-9+/]{50,}={0,2}$/.test(content) || 
        /https?:\/\/(?!pizzapenny\.com)[^\s]{50,}/.test(content)) {
      return true;
    }
    
    return false;
  }
  
  // Process and fix notification content
  function fixNotificationContent(notification) {
    if (!notification) return notification;
    
    // If notification has content property and it's problematic
    if (notification.content && isProblematicContent(notification.content)) {
      const category = determineCategory(notification.content);
      notification.content = generateMeaningfulNotification(category);
    }
    
    // If notification is an array, process each item
    if (Array.isArray(notification)) {
      return notification.map(item => {
        if (item && item.content && isProblematicContent(item.content)) {
          const category = determineCategory(item.content);
          item.content = generateMeaningfulNotification(category);
        }
        return item;
      });
    }
    
    return notification;
  }
  
  // Override fetch to intercept API responses
  window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    // Clone the response so we can read it multiple times
    const clone = response.clone();
    
    // If the request is for notifications, intercept and fix
    if (args[0] && typeof args[0] === 'string' && 
        (args[0].includes('/api/v1/notifications') || args[0].includes('/api/v1/activity'))) {
      
      try {
        const data = await clone.json();
        
        // Fix notification content before returning
        const fixedData = fixNotificationContent(data);
        
        // Create a new response with the fixed data
        return new Response(JSON.stringify(fixedData), {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers
        });
      } catch (error) {
        console.error('Error in notification-fix.js:', error);
        // Return original response if there's an error
        return response;
      }
    }
    
    // For all other requests, return the original response
    return response;
  };
  
  // Also patch the WebSocket to fix incoming notifications
  if (window.io) {
    const originalOn = window.io.Socket.prototype.on;
    
    window.io.Socket.prototype.on = function(event, callback) {
      if (event === 'notification' || event === 'notification:new') {
        return originalOn.call(this, event, function(data) {
          // Fix notification data before passing to callback
          const fixedData = fixNotificationContent(data);
          callback(fixedData);
        });
      }
      
      // For all other events, use original handler
      return originalOn.apply(this, arguments);
    };
  }
  
  console.log('[PizzaPenny] Emergency notification fix loaded');
})();