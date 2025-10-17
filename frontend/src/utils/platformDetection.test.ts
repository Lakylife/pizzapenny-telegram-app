// utils/platformDetection.test.ts
import { detectPlatform, getPlatformDescription, type PlatformType } from './platformDetection';

// Mock window and navigator for testing
const createMockEnvironment = (userAgent: string, screenWidth: number = 1024, hasTouch: boolean = false, telegramPlatform?: string) => {
  // Mock navigator
  Object.defineProperty(global.navigator, 'userAgent', {
    value: userAgent,
    writable: true
  });
  
  Object.defineProperty(global.navigator, 'maxTouchPoints', {
    value: hasTouch ? 1 : 0,
    writable: true
  });

  // Mock window
  Object.defineProperty(global.window, 'innerWidth', {
    value: screenWidth,
    writable: true
  });

  // Mock touch events
  if (hasTouch) {
    (global.window as any).ontouchstart = true;
  } else {
    delete (global.window as any).ontouchstart;
  }

  // Mock media queries
  Object.defineProperty(global.window, 'matchMedia', {
    value: (query: string) => ({
      matches: query.includes('hover: hover') ? !hasTouch : false,
    }),
    writable: true
  });

  // Mock Telegram WebApp
  if (telegramPlatform) {
    (global.window as any).Telegram = {
      WebApp: {
        platform: telegramPlatform
      }
    };
  } else {
    delete (global.window as any).Telegram;
  }
};

describe('Platform Detection', () => {
  beforeEach(() => {
    // Reset environment
    delete (global.window as any).Telegram;
    delete (global.window as any).TelegramWebviewProxy;
  });

  describe('iOS Detection', () => {
    test('should detect iPhone', () => {
      createMockEnvironment('Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)', 375, true);
      const result = detectPlatform();
      expect(result.platform).toBe('ios');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });

    test('should detect iPad', () => {
      createMockEnvironment('Mozilla/5.0 (iPad; CPU OS 14_7_1 like Mac OS X)', 768, true);
      const result = detectPlatform();
      expect(result.platform).toBe('ios');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });
  });

  describe('Android Detection', () => {
    test('should detect Android phone', () => {
      createMockEnvironment('Mozilla/5.0 (Linux; Android 11; SM-G991B)', 375, true);
      const result = detectPlatform();
      expect(result.platform).toBe('android');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });

    test('should detect Android tablet', () => {
      createMockEnvironment('Mozilla/5.0 (Linux; Android 11; SM-T870)', 768, true);
      const result = detectPlatform();
      expect(result.platform).toBe('android');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });
  });

  describe('Desktop Detection', () => {
    test('should detect Windows desktop', () => {
      createMockEnvironment('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 1920, false);
      const result = detectPlatform();
      expect(result.platform).toBe('desktop');
      expect(result.isDesktop).toBe(true);
      expect(result.isAllowed).toBe(false);
    });

    test('should detect macOS desktop', () => {
      createMockEnvironment('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 1440, false);
      const result = detectPlatform();
      expect(result.platform).toBe('desktop');
      expect(result.isDesktop).toBe(true);
      expect(result.isAllowed).toBe(false);
    });

    test('should detect Linux desktop', () => {
      createMockEnvironment('Mozilla/5.0 (X11; Linux x86_64)', 1920, false);
      const result = detectPlatform();
      expect(result.platform).toBe('desktop');
      expect(result.isDesktop).toBe(true);
      expect(result.isAllowed).toBe(false);
    });
  });

  describe('Telegram Platform Detection', () => {
    test('should prioritize Telegram iOS platform detection', () => {
      createMockEnvironment('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 1920, false, 'ios');
      const result = detectPlatform();
      expect(result.platform).toBe('ios');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
      expect(result.confidence).toBe('high');
    });

    test('should prioritize Telegram Android platform detection', () => {
      createMockEnvironment('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 1920, false, 'android');
      const result = detectPlatform();
      expect(result.platform).toBe('android');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
      expect(result.confidence).toBe('high');
    });

    test('should detect Telegram desktop platform', () => {
      createMockEnvironment('Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)', 375, true, 'desktop');
      const result = detectPlatform();
      expect(result.platform).toBe('desktop');
      expect(result.isDesktop).toBe(true);
      expect(result.isAllowed).toBe(false);
      expect(result.confidence).toBe('high');
    });
  });

  describe('WebviewProxy Detection', () => {
    test('should detect TelegramWebviewProxy as mobile', () => {
      createMockEnvironment('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 1920, false);
      (global.window as any).TelegramWebviewProxy = {};
      
      const result = detectPlatform();
      expect(result.platform).toBe('mobile');
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    test('should handle unknown user agents with small screen as mobile', () => {
      createMockEnvironment('Unknown/1.0', 375, true);
      const result = detectPlatform();
      expect(result.isMobile).toBe(true);
      expect(result.isAllowed).toBe(true);
    });

    test('should handle unknown user agents with large screen as desktop', () => {
      createMockEnvironment('Unknown/1.0', 1920, false);
      const result = detectPlatform();
      expect(result.isDesktop).toBe(true);
      expect(result.isAllowed).toBe(false);
    });
  });

  describe('Platform Descriptions', () => {
    test('should return correct descriptions', () => {
      expect(getPlatformDescription('ios')).toBe('iOS Device (iPhone/iPad)');
      expect(getPlatformDescription('android')).toBe('Android Device');
      expect(getPlatformDescription('mobile')).toBe('Mobile Device');
      expect(getPlatformDescription('desktop')).toBe('Desktop Computer');
      expect(getPlatformDescription('unknown')).toBe('Unknown Device');
    });
  });
});

// Export for manual testing
export const testPlatformDetection = () => {
  console.log('=== Platform Detection Test ===');
  
  const testCases = [
    {
      name: 'iPhone',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)',
      width: 375,
      touch: true
    },
    {
      name: 'Android Phone',
      userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-G991B)',
      width: 375,
      touch: true
    },
    {
      name: 'Windows Desktop',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      width: 1920,
      touch: false
    },
    {
      name: 'macOS Desktop',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      width: 1440,
      touch: false
    }
  ];

  testCases.forEach(testCase => {
    createMockEnvironment(testCase.userAgent, testCase.width, testCase.touch);
    const result = detectPlatform();
    console.log(`${testCase.name}:`, {
      platform: result.platform,
      isMobile: result.isMobile,
      isAllowed: result.isAllowed,
      confidence: result.confidence
    });
  });
};