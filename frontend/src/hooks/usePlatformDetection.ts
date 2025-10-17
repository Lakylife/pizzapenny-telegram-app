// hooks/usePlatformDetection.ts
import { useState, useEffect } from 'react';
import { detectPlatform, logPlatformDetection, type PlatformDetectionResult } from '../utils/platformDetection';

export const usePlatformDetection = (): PlatformDetectionResult => {
  const [platformInfo, setPlatformInfo] = useState<PlatformDetectionResult>(() => {
    // Initialize with detection result to avoid flash of wrong state
    return detectPlatform();
  });

  useEffect(() => {
    const updatePlatformInfo = () => {
      const result = detectPlatform();
      setPlatformInfo(result);
      
      // Log detailed info in development
      logPlatformDetection();
    };

    // Initial detection
    updatePlatformInfo();

    // Re-detect on window resize (for responsive detection)
    const handleResize = () => {
      // Debounce resize events
      clearTimeout((window as any).platformDetectionTimeout);
      (window as any).platformDetectionTimeout = setTimeout(updatePlatformInfo, 150);
    };

    // Re-detect on orientation change (mobile devices)
    const handleOrientationChange = () => {
      // Add small delay for orientation change to complete
      setTimeout(updatePlatformInfo, 300);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
      clearTimeout((window as any).platformDetectionTimeout);
    };
  }, []);

  return platformInfo;
};