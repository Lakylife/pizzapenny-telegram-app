import { useState, useEffect } from 'react';

export const useOfflineDetection = () => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [retryCount, setRetryCount] = useState(0);
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setRetryCount(0);
    };

    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const attemptReconnection = () => {
    setReconnecting(true);
    setRetryCount(prev => prev + 1);

    // Try to fetch a small resource to test connection
    fetch('/api/health', { method: 'HEAD' })
      .then(() => {
        setIsOffline(false);
        setRetryCount(0);
      })
      .catch(() => {
        setIsOffline(true);
      })
      .finally(() => {
        setReconnecting(false);
      });
  };

  return {
    isOffline,
    retryCount,
    reconnecting,
    attemptReconnection,
  };
};