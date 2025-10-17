import { useEffect, useState } from 'react';

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export const useTelegramWebApp = () => {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<TelegramUser | null>(null);

  useEffect(() => {
    if (window.Telegram && window.Telegram.WebApp) {
      const tg = window.Telegram.WebApp;

      // Set ready state
      setIsReady(true);

      // Get user data
      if (tg.initDataUnsafe?.user) {
        setUser(tg.initDataUnsafe.user);
      }

      // Configure theme colors
      const configureTheme = () => {
        tg.setHeaderColor('#1f2937');
        tg.setBackgroundColor('#111827');
        
        if (tg.isVersionAtLeast('6.10')) {
          tg.setBottomBarColor('#1f2937');
        }
      };

      // Configure app behavior
      const configureApp = () => {
        // IMPORTANT: Disable vertical swipes to prevent pull-to-close
        if (tg.isVersionAtLeast('7.7') && tg.disableVerticalSwipes) {
          tg.disableVerticalSwipes();
          console.log('[TG WebApp] Disabled vertical swipes to prevent pull-to-close');
        }
        
        // Enable closing confirmation to prevent accidental closure
        if (tg.isVersionAtLeast('6.2')) {
          tg.enableClosingConfirmation();
          console.log('[TG WebApp] Enabled closing confirmation');
        }
        
        // Force expand to full height immediately
        console.log('[TG WebApp] Initial expand - isExpanded:', tg.isExpanded);
        tg.expand();
        
        // Double-check after a short delay
        setTimeout(() => {
          if (!tg.isExpanded) {
            console.log('[TG WebApp] Re-expanding app');
            tg.expand();
          }
        }, 100);
      };

      // Handle viewport changes - maintain full height
      const handleViewportChange = () => {
        console.log('[TG WebApp] Viewport changed:', {
          isExpanded: tg.isExpanded,
          viewportHeight: tg.viewportHeight,
          viewportStableHeight: tg.viewportStableHeight
        });
        
        // Always try to maintain expanded state
        if (!tg.isExpanded) {
          console.log('[TG WebApp] Auto-expanding due to viewport change');
          tg.expand();
        }
      };

      // Handle activation/deactivation events (Bot API 8.0+)
      const handleActivated = () => {
        console.log('[TG WebApp] App activated');
        if (!tg.isExpanded) {
          tg.expand();
        }
      };

      const handleDeactivated = () => {
        console.log('[TG WebApp] App deactivated');
      };

      // Setup event listeners
      tg.onEvent('viewportChanged', handleViewportChange);
      
      // Add activation listeners if supported
      if (tg.isVersionAtLeast('8.0')) {
        tg.onEvent('activated', handleActivated);
        tg.onEvent('deactivated', handleDeactivated);
      }
      
      // Listen for theme changes
      tg.onEvent('themeChanged', configureTheme);

      // Initial configuration
      configureTheme();
      configureApp();
      
      // Signal that the app is ready
      tg.ready();

      // Cleanup
      return () => {
        tg.offEvent('viewportChanged', handleViewportChange);
        tg.offEvent('themeChanged', configureTheme);
        
        if (tg.isVersionAtLeast('8.0')) {
          tg.offEvent('activated', handleActivated);
          tg.offEvent('deactivated', handleDeactivated);
        }
      };
    }
  }, []);

  // Utility functions
  const showMainButton = (text: string, onClick: () => void) => {
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.MainButton.setText(text);
      tg.MainButton.onClick(onClick);
      tg.MainButton.show();
    }
  };

  const hideMainButton = () => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.MainButton.hide();
    }
  };

  const showAlert = (message: string) => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.showAlert(message);
    } else {
      alert(message);
    }
  };

  const showConfirm = (message: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Telegram?.WebApp) {
        window.Telegram.WebApp.showConfirm(message, (confirmed: boolean) => {
          resolve(confirmed);
        });
      } else {
        resolve(confirm(message));
      }
    });
  };

  const showPopup = (params: any): Promise<string | null> => {
    return new Promise((resolve) => {
      if (window.Telegram?.WebApp && window.Telegram.WebApp.isVersionAtLeast('6.2')) {
        window.Telegram.WebApp.showPopup(params, (buttonId: string) => {
          resolve(buttonId);
        });
      } else {
        resolve(null);
      }
    });
  };

  const hapticFeedback = {
    impact: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium') => {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred(style);
      }
    },
    notification: (type: 'error' | 'success' | 'warning' = 'success') => {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred(type);
      }
    },
    selection: () => {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      }
    }
  };

  const openLink = (url: string, options?: { try_instant_view?: boolean }) => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.openLink(url, options);
    } else {
      window.open(url, '_blank');
    }
  };

  const openTelegramLink = (url: string) => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  };

  const share = (url: string, text?: string) => {
    if (window.Telegram?.WebApp && window.Telegram.WebApp.isVersionAtLeast('6.1')) {
      window.Telegram.WebApp.switchInlineQuery(text || '', ['users', 'groups', 'channels']);
    } else {
      // Fallback to native share
      if (navigator.share) {
        navigator.share({ url, text });
      }
    }
  };

  const getInitData = () => {
    if (window.Telegram?.WebApp) {
      return window.Telegram.WebApp.initData;
    }
    return '';
  };

  const getColorScheme = () => {
    if (window.Telegram?.WebApp) {
      return window.Telegram.WebApp.colorScheme;
    }
    return 'light';
  };

  const getViewportHeight = () => {
    if (window.Telegram?.WebApp) {
      return window.Telegram.WebApp.viewportHeight;
    }
    return window.innerHeight;
  };

  const getViewportStableHeight = () => {
    if (window.Telegram?.WebApp) {
      return window.Telegram.WebApp.viewportStableHeight;
    }
    return window.innerHeight;
  };

  return {
    isReady,
    user,
    showMainButton,
    hideMainButton,
    showAlert,
    showConfirm,
    showPopup,
    hapticFeedback,
    openLink,
    openTelegramLink,
    share,
    getInitData,
    getColorScheme,
    getViewportHeight,
    getViewportStableHeight,
    webApp: window.Telegram?.WebApp
  };
};