// utils/platformDetection.ts
export type PlatformType = 'ios' | 'android' | 'mobile' | 'desktop' | 'unknown';

export interface PlatformDetectionResult {
  platform: PlatformType;
  isMobile: boolean;
  isDesktop: boolean;
  isAllowed: boolean;
  userAgent: string;
  telegramPlatform?: string;
  confidence: 'high' | 'medium' | 'low';
}

/**
 * Detects the current platform and determines if mobile access should be allowed
 */
export const detectPlatform = (): PlatformDetectionResult => {
  const userAgent = navigator.userAgent.toLowerCase();
  let platform: PlatformType = 'unknown';
  let confidence: 'high' | 'medium' | 'low' = 'low';
  let telegramPlatform: string | undefined;

  // Get Telegram platform information if available
  if (window.Telegram?.WebApp) {
    const tgWebApp = window.Telegram.WebApp as any;
    if (tgWebApp.platform) {
      telegramPlatform = tgWebApp.platform.toLowerCase();
      confidence = 'high'; // Telegram's own platform detection is most reliable
    }
  }

  // Detection method 1: Telegram platform property (highest confidence)
  if (telegramPlatform) {
    if (telegramPlatform.includes('ios') || telegramPlatform === 'ios') {
      platform = 'ios';
    } else if (telegramPlatform.includes('android') || telegramPlatform === 'android') {
      platform = 'android';
    } else if (telegramPlatform.includes('mobile')) {
      platform = 'mobile';
    } else if (telegramPlatform.includes('desktop') || 
               telegramPlatform.includes('macos') || 
               telegramPlatform.includes('windows') || 
               telegramPlatform.includes('linux')) {
      platform = 'desktop';
    }
  }

  // Detection method 2: User agent analysis (medium confidence)
  if (platform === 'unknown') {
    confidence = 'medium';
    
    // iOS Detection
    if (/ipad|iphone|ipod/.test(userAgent)) {
      platform = 'ios';
    }
    // iPadOS on iOS 13+ reports as Macintosh with touch
    else if ((/macintosh|mac os/.test(userAgent)) &&
             (navigator.maxTouchPoints > 1 || 'ontouchstart' in window)) {
      platform = 'ios';
    }
    // Android Detection
    else if (userAgent.includes('android')) {
      platform = 'android';
    }
    // Other mobile devices
    else if (/mobile|webos|blackberry|iemobile|opera mini|fennec/.test(userAgent)) {
      platform = 'mobile';
    }
    // Desktop detection
    else if (/windows|mac os|linux|x11/.test(userAgent) && 
             !/mobile|tablet|android|ios/.test(userAgent)) {
      platform = 'desktop';
    }
  }

  // Detection method 3: Environment checks (low confidence)
  // Also allow WebviewProxy to override previous classification (Telegram mobile webview)
  const hasWebviewProxy = typeof (window as any).TelegramWebviewProxy !== 'undefined';
  if (hasWebviewProxy) {
    platform = 'mobile';
  }

  if (platform === 'unknown') {
    confidence = 'low';
    
    // Check touch capabilities and screen size
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isSmallScreen = window.innerWidth <= 768;
    const isHoverCapable = window.matchMedia('(hover: hover)').matches;
    
    if (hasTouch && isSmallScreen && !isHoverCapable) {
      platform = 'mobile';
    } else if (isHoverCapable && window.innerWidth > 1024) {
      platform = 'desktop';
    } else {
      // Final fallback based on screen size
      platform = isSmallScreen ? 'mobile' : 'desktop';
    }
  }

  // Set flags
  const isMobile = ['ios', 'android', 'mobile'].includes(platform);
  const isDesktop = platform === 'desktop';
  const isAllowed = isMobile; // Only allow mobile devices

  return {
    platform,
    isMobile,
    isDesktop,
    isAllowed,
    userAgent,
    telegramPlatform,
    confidence
  };
};

/**
 * Checks if the current platform is mobile
 */
export const isMobilePlatform = (): boolean => {
  return detectPlatform().isMobile;
};

/**
 * Checks if the current platform is desktop
 */
export const isDesktopPlatform = (): boolean => {
  return detectPlatform().isDesktop;
};

/**
 * Checks if the current platform should be allowed access
 */
export const isPlatformAllowed = (): boolean => {
  return detectPlatform().isAllowed;
};

/**
 * Gets a human-readable platform description
 */
export const getPlatformDescription = (platform: PlatformType): string => {
  switch (platform) {
    case 'ios':
      return 'iOS Device (iPhone/iPad)';
    case 'android':
      return 'Android Device';
    case 'mobile':
      return 'Mobile Device';
    case 'desktop':
      return 'Desktop Computer';
    default:
      return 'Unknown Device';
  }
};

/**
 * Development helper: logs detailed platform detection info
 */
export const logPlatformDetection = (): void => {
  if (process.env.NODE_ENV === 'development') {
    const result = detectPlatform();
    console.group('[Platform Detection] Results');
    console.log('Platform:', result.platform);
    console.log('Description:', getPlatformDescription(result.platform));
    console.log('Is Mobile:', result.isMobile);
    console.log('Is Desktop:', result.isDesktop);
    console.log('Is Allowed:', result.isAllowed);
    console.log('Confidence:', result.confidence);
    console.log('Telegram Platform:', result.telegramPlatform || 'Not available');
    console.log('User Agent:', result.userAgent.substring(0, 100) + '...');
    console.log('Screen Size:', `${window.innerWidth}x${window.innerHeight}`);
    console.log('Touch Points:', navigator.maxTouchPoints);
    console.log('Has Touch:', 'ontouchstart' in window);
    console.log('Hover Capable:', window.matchMedia('(hover: hover)').matches);
    console.log('WebviewProxy:', typeof (window as any).TelegramWebviewProxy !== 'undefined');
    console.groupEnd();
  }
};
