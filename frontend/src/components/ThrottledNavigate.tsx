// frontend/src/components/ThrottledNavigate.tsx
import { useNavigate } from 'react-router-dom';
import { useCallback, useRef } from 'react';

let lastNavigationTime = 0;
const NAVIGATION_THROTTLE_MS = 300; // Minimum 300ms between navigations

export const useThrottledNavigate = () => {
  const navigate = useNavigate();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const throttledNavigate = useCallback((to: string | -1, options?: any) => {
    const now = Date.now();
    
    // Clear any pending navigation
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    if (now - lastNavigationTime < NAVIGATION_THROTTLE_MS) {
      // Queue the navigation for later
      timeoutRef.current = setTimeout(() => {
        if (typeof to === 'string') {
          navigate(to, options);
        } else {
          navigate(to);
        }
        lastNavigationTime = Date.now();
        timeoutRef.current = null;
      }, NAVIGATION_THROTTLE_MS - (now - lastNavigationTime));
      return;
    }
    
    // Navigate immediately
    if (typeof to === 'string') {
      navigate(to, options);
    } else {
      navigate(to);
    }
    lastNavigationTime = now;
  }, [navigate]);

  return throttledNavigate;
};