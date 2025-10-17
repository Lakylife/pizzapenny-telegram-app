// frontend/src/utils/analytics.ts

// Declare window.telegramAnalytics type
declare global {
  interface Window {
    telegramAnalytics?: {
      track: (eventName: string, parameters?: Record<string, any>) => void;
    };
    TelegramAnalytics?: {
      track: (eventName: string, parameters?: Record<string, any>) => void;
    };
  }
}

let isInitialized = false;

export const initAnalytics = async () => {
  // Analytics is initialized in index.html
  // Just check if it's available
  if (window.telegramAnalytics || window.TelegramAnalytics) {
    isInitialized = true;
    console.log('[Analytics] Telegram Analytics available');
  } else {
    console.log('[Analytics] Waiting for Telegram Analytics to load...');
    // Wait a bit for the script to load
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (window.telegramAnalytics || window.TelegramAnalytics) {
      isInitialized = true;
      console.log('[Analytics] Telegram Analytics loaded');
    }
  }
};

export const trackAnalyticsEvent = (eventName: string, parameters?: Record<string, any>) => {
  try {
    // Try both possible window objects
    const analytics = window.TelegramAnalytics || window.telegramAnalytics;
    
    if (analytics && analytics.track) {
      analytics.track(eventName, parameters);
      console.log('[Analytics] Event tracked:', eventName, parameters);
    } else {
      console.warn('[Analytics] Not available for tracking:', eventName);
    }
  } catch (error) {
    console.error('[Analytics] Failed to track event:', eventName, error);
  }
};

// Predefined event types for consistency
export const ANALYTICS_EVENTS = {
  PAGE_VIEW: 'page_view',
  FARMING_STARTED: 'farming_started',
  FARMING_STOPPED: 'farming_stopped',
  TASK_COMPLETED: 'task_completed',
  GAME_STARTED: 'game_started',
  GAME_COMPLETED: 'game_completed',
  WALLET_CONNECTED: 'wallet_connected',
  TOKEN_TRANSFER: 'token_transfer',
  STAKING_STARTED: 'staking_started',
  LEVEL_UP: 'level_up',
  PREMIUM_PURCHASE: 'premium_purchase'
} as const;

// Enhanced tracking function with automatic initialization
export const trackEvent = (eventName: string, data: Record<string, any> = {}): void => {
  // Ensure analytics is initialized
  if (!isInitialized) {
    initAnalytics().then(() => {
      if (isInitialized) {
        trackAnalyticsEvent(eventName, data);
      }
    });
    return;
  }
  
  try {
    // Track event with enriched data
    const enrichedData = {
      ...data,
      timestamp: new Date().toISOString(),
      userId: data.user_id || data.userId || 'anonymous',
    };
    
    trackAnalyticsEvent(eventName, enrichedData);
  } catch (error) {
    console.error('[Analytics] Error tracking event:', error);
  }
};