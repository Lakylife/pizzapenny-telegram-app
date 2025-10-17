// hooks/useSocket.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './useAuth';

interface UseSocketOptions {
  autoConnect?: boolean;
  namespace?: string;
}

export const useSocket = (options: UseSocketOptions = {}) => {
  const { autoConnect = true, namespace = '' } = options;
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const socketRef = useRef<Socket | null>(null);

  // Check if we're in Telegram environment early
  const isTelegramEnvironment = () => {
    return (
      // Telegram WebApp is available and has init data
      (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData && window.Telegram.WebApp.initData.length > 0) ||
      // User agent contains Telegram
      navigator.userAgent.includes('Telegram') ||
      // URL contains tgWebAppData parameter
      window.location.search.includes('tgWebAppData') ||
      // Check for Telegram specific window properties
      window.TelegramWebviewProxy
    );
  };

  // If not in Telegram environment, return early with disabled socket
  if (!isTelegramEnvironment()) {
    return {
      socket: null,
      isConnected: false,
      isPending: false,
      error: null,
      connect: () => {
        console.log('Socket connection disabled - not in Telegram environment');
      },
      disconnect: () => {},
      on: () => {},
      off: () => {},
      emit: () => false
    };
  }

  // Create socket connection with connection throttling
  const lastConnectionAttempt = useRef<number>(0);
  const MIN_CONNECTION_INTERVAL = 5000; // Minimum 5 seconds between connection attempts
  
  const connect = useCallback(() => {
    const now = Date.now();
    
    // Throttle connection attempts to prevent rapid connect/disconnect cycles
    if (now - lastConnectionAttempt.current < MIN_CONNECTION_INTERVAL) {
      console.log('Socket connection throttled - too soon since last attempt');
      return;
    }

    const token = localStorage.getItem('authToken');
    if (!user || !token) {
      return;
    }

    if (socketRef.current && socketRef.current.connected) {
      return;
    }

    lastConnectionAttempt.current = now;
    setIsPending(true);
    setError(null);

    // Close any existing socket
    if (socketRef.current) {
      socketRef.current.close();
    }

    // Create new socket connection
    try {
      // Use relative path for socket connection (nginx will proxy)
      const socket = io(namespace, {
        auth: {
          token: token,  // The websocket handler expects just token
          userId: user.id,
          telegramId: user.telegram_id
        },
        transports: ['websocket', 'polling'],
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 5000, // Increased delay between reconnection attempts
        reconnectionDelayMax: 20000, // Increased max delay
        timeout: 20000, // Reduced timeout to fail faster
        upgrade: true,
        forceNew: false
      });

      // Set up event handlers
      socket.on('connect', () => {
        console.log('Socket connected');
        setIsConnected(true);
        setIsPending(false);
      });

      socket.on('disconnect', (reason) => {
        console.log(`Socket disconnected: ${reason}`);
        setIsConnected(false);
      });

      socket.on('connect_error', (err) => {
        console.error('Socket connection error:', err);
        setError(err);
        setIsPending(false);
      });

      // Store socket reference
      socketRef.current = socket;
    } catch (err) {
      console.error('Error creating socket:', err);
      setError(err instanceof Error ? err : new Error(String(err)));
      setIsPending(false);
    }
  }, [user, namespace]);

  // Disconnect socket
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  // Listen for events
  const on = useCallback((event: string, callback: (...args: any[]) => void) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback);
    }
  }, []);

  // Remove event listener
  const off = useCallback((event: string, callback?: (...args: any[]) => void) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback);
    }
  }, []);

  // Emit event
  const emit = useCallback((event: string, ...args: any[]) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(event, ...args);
      return true;
    }
    return false;
  }, []);

  // Auto-connect when component mounts
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (autoConnect && user && token) {
      connect();
    }

    // Clean up on unmount
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [autoConnect, user, connect]);

  return {
    socket: socketRef.current,
    isConnected,
    isPending,
    error,
    connect,
    disconnect,
    on,
    off,
    emit
  };
};