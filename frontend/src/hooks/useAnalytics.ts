// frontend/src/hooks/useAnalytics.ts
import { useEffect, useState } from 'react';
import { initAnalytics, trackEvent as analyticsTrackEvent, ANALYTICS_EVENTS } from '../utils/analytics';

export const useAnalytics = () => {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    initAnalytics().then(() => {
      setIsInitialized(true);
    });
  }, []);

  const trackEvent = (eventName: string, data?: Record<string, any>) => {
    analyticsTrackEvent(eventName, data);
  };

  return {
    trackEvent,
    isInitialized,
    events: ANALYTICS_EVENTS
  };
};