// Force refresh if modal fix is not applied - Enhanced for mobile Telegram
(function() {
  console.log('🔧 Checking modal fix... (Mobile Enhanced)');
  
  // Detect if we're in Telegram WebView
  const isTelegram = window.Telegram && window.Telegram.WebApp;
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  console.log('📱 Environment:', { isTelegram, isMobile, userAgent: navigator.userAgent });
  
  // More aggressive approach for mobile Telegram
  const checkAndFix = function() {
    try {
      // Check if our modal fix CSS is applied
      const testElement = document.createElement('div');
      testElement.className = 'slideup-modal-backdrop';
      testElement.style.display = 'none';
      document.body.appendChild(testElement);
      
      const computedStyle = window.getComputedStyle(testElement);
      const zIndex = computedStyle.zIndex;
      
      document.body.removeChild(testElement);
      
      console.log('🔧 Modal backdrop z-index:', zIndex);
      
      const expectedZIndex = isMobile ? '2147483647' : '999999';
      const refreshKey = isMobile ? 'mobile-modal-fix-refreshed' : 'modal-fix-refreshed';
      
      // If z-index is not our expected value, force refresh
      if (zIndex !== expectedZIndex && !sessionStorage.getItem(refreshKey)) {
        console.log('🔧 Modal fix not applied, forcing refresh...');
        sessionStorage.setItem(refreshKey, 'true');
        
        // Clear all caches on mobile
        if (isMobile && isTelegram) {
          console.log('📱 Clearing mobile Telegram cache...');
          if ('caches' in window) {
            caches.keys().then(function(names) {
              names.forEach(function(name) {
                caches.delete(name);
              });
            });
          }
        }
        
        // Force hard refresh
        window.location.href = window.location.href + '?t=' + Date.now();
      } else {
        console.log('✅ Modal fix applied successfully!');
        sessionStorage.removeItem(refreshKey);
      }
    } catch (error) {
      console.error('❌ Error checking modal fix:', error);
    }
  };
  
  // Multiple check points for better reliability
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setTimeout(checkAndFix, 500);
    });
  } else {
    setTimeout(checkAndFix, 100);
  }
  
  window.addEventListener('load', function() {
    setTimeout(checkAndFix, 1000);
  });
  
  // Extra check for mobile Telegram after 3 seconds
  if (isMobile && isTelegram) {
    setTimeout(checkAndFix, 3000);
  }
})();