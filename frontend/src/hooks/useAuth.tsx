import { useState, useEffect, createContext, useContext } from 'react';
import { api } from '../utils/api';
import { User } from '../types';
import { detectUserTimezone } from '../utils/timezone';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (telegramData: any) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refresh user data at regular intervals (much less frequent to avoid rate limiting)
  useEffect(() => {
    if (user && !loading) {
      const intervalId = setInterval(() => {
        refreshUser();
      }, 900000); // Refresh every 15 minutes to reduce backend load
      
      return () => clearInterval(intervalId);
    }
  }, [user, loading]);

  // In-memory fallback for token storage
  const [memoryToken, setMemoryToken] = useState<string | null>(null);
  
  // Safe storage access functions
  const safeGetToken = () => {
    try {
      return localStorage.getItem('authToken');
    } catch (e) {
      console.warn('Error accessing localStorage, using memory fallback');
      return memoryToken;
    }
  };
  
  const safeSetToken = (token: string) => {
    setMemoryToken(token); // Always set memory token
    try {
      localStorage.setItem('authToken', token);
      return true;
    } catch (e) {
      console.warn('Error saving to localStorage, using memory fallback only');
      return false;
    }
  };
  
  const safeRemoveToken = () => {
    setMemoryToken(null);
    try {
      localStorage.removeItem('authToken');
    } catch (e) {
      console.warn('Error removing from localStorage');
    }
  };
  
  // Check existing session
  useEffect(() => {
    let isMounted = true; // To prevent state updates after unmount
    let retryCount = 0;
    const maxRetries = 3;
    
    const checkAuth = async () => {
      try {
        const token = safeGetToken();
        console.log('Checking auth token:', token ? 'Token found' : 'No token');
        
        if (!token || token.trim() === '') {
          console.log('No valid token found, skipping auth check');
          if (isMounted) setLoading(false);
          return;
        }

        // Add a timestamp parameter to prevent browser caching
        const response = await api.get(`/user/profile?_t=${Date.now()}`);
        console.log('Profile response:', response.data);
        
        // Backend returns { success: true, data: profile }
        const userData = response.data.data;
        console.log('Full user data:', userData);
        
        if (userData && userData.id) {
          console.log('Setting user from profile:', userData);
          console.log('User referral_code:', userData.referral_code);
          console.log('User tokens:', userData.tokens);
          if (isMounted) setUser(userData);
          // Reset retry count on success
          retryCount = 0;
        } else {
          console.error('Invalid user data format:', response.data);
          safeRemoveToken();
          if (isMounted) setUser(null);
        }
      } catch (error: any) {
        console.error('Auth check failed:', error);
        
        // Don't remove token on network errors, rate limiting, or temporary server issues
        const isNetworkError = !error.response;
        const isRateLimitError = error.response?.status === 429;
        const isServerError = error.response?.status >= 500;
        
        if (!isNetworkError && !isRateLimitError && !isServerError) {
          console.log('Removing auth token due to auth error');
          safeRemoveToken();
        } else if (retryCount < maxRetries) {
          // Retry on network errors or rate limiting, with exponential backoff
          retryCount++;
          const backoffDelay = Math.min(1000 * Math.pow(2, retryCount), 8000);
          console.log(`Retrying auth check in ${backoffDelay}ms (attempt ${retryCount} of ${maxRetries})`);
          
          setTimeout(() => {
            if (isMounted) checkAuth();
          }, backoffDelay);
          return; // Don't update loading state yet as we're retrying
        }
        
        const errorMessage = isRateLimitError
          ? 'Too many requests. Please try again in a few moments.' 
          : (error.response?.data?.message || 'Authentication check failed');
        
        if (isMounted) {
          setError(errorMessage);
          setUser(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    checkAuth();
    
    return () => {
      isMounted = false; // Clean up to prevent state updates after unmount
    };
  }, []);

  const login = async (telegramData: any) => {
    console.log('Login attempt with data:', telegramData);
    setError(null);
    setLoading(true);
    
    try {
      if (!telegramData || !telegramData.id) {
        throw new Error('Invalid Telegram data: missing user ID');
      }
      
      // Clear any existing token first
      safeRemoveToken();
      
      // Single login attempt - no retries
      try {
        const response = await api.post('/auth/login', {
          telegram_id: telegramData.id.toString(),
          username: telegramData.username || `user_${telegramData.id}`,
          first_name: telegramData.first_name || '',
          last_name: telegramData.last_name || '',
          init_data: telegramData.init_data || null,
          referral_code: telegramData.referral_code || null,
          timezone: detectUserTimezone(),
          _t: Date.now() // Add timestamp to prevent caching
        });
  
        console.log('Login response:', response.data);
  
        if (response.data.success && response.data.token) {
          // Store token with safer approach using our wrapper function
          safeRemoveToken(); // Clear first
          const tokenSaved = safeSetToken(response.data.token);
          
          // No need to verify - our wrapper handles the fallback to memory
          if (!tokenSaved) {
            console.warn('Token not saved to localStorage, using memory fallback');
          }
          
          // Set user data now that we have a valid token
          if (response.data.user) {
            console.log('Setting user data:', response.data.user);
            console.log('User referral_code:', response.data.user.referral_code);
            console.log('User tokens:', response.data.user.tokens);
            setUser(response.data.user);
            return; // Success!
          }
        } else {
          throw new Error(response.data.message || 'Login failed');
        }
      } catch (err: any) {
        // No retry - just handle the error
        const errorMessage = err.response?.data?.message || err.message || 'Login failed';
        setError(errorMessage);
        throw err;
      }
    } catch (error: any) {
      console.error('Login error:', error);
      safeRemoveToken(); // Ensure token is removed on failure
      const errorMessage = error.response?.data?.message || error.message || 'Login failed';
      setError(errorMessage);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      const token = safeGetToken();
      if (token) {
        await api.post('/auth/logout');
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      safeRemoveToken();
      setUser(null);
      setError(null);
      window.location.href = '/';
    }
  };

  const refreshUser = async (forceRefresh = false) => {
    try {
      console.log('Refreshing user data', forceRefresh ? '(force)' : '');
      
      // Clear any cached data on force refresh
      if (forceRefresh) {
        try {
          // Clear data cache if available
          if (typeof window !== 'undefined' && window.localStorage) {
            const keys = Object.keys(localStorage);
            keys.forEach(key => {
              if (key.includes('user') || key.includes('profile') || key.includes('auth')) {
                console.log(`Clearing cached data: ${key}`);
                localStorage.removeItem(key);
              }
            });
          }
        } catch (e) {
          console.warn('Could not clear localStorage:', e);
        }
      }
      
      // Add cache buster for force refresh
      const url = forceRefresh ? `/user/profile?t=${Date.now()}` : '/user/profile';
      const response = await api.get(url);
      
      // Backend returns { success: true, data: profile }
      if (response.data && response.data.success && response.data.data) {
        const userData = response.data.data;
        console.log('User data refreshed:', userData);
        console.log('Refreshed username:', userData.username); // Log username specifically
        console.log('Refreshed referral_code:', userData.referral_code);
        console.log('Refreshed tokens:', userData.tokens);
        
        // Always use the server's username as it's the most accurate
        setUser(userData);
      } else {
        console.error('Invalid refresh response:', response.data);
      }
    } catch (error: any) {
      console.error('Failed to refresh user:', error);
      
      // Only logout on actual auth failures, not on network/server errors
      const isNetworkError = !error.response;
      const isServerError = error.response?.status >= 500;
      
      if (!isNetworkError && !isServerError) {
        // Only logout on 401/403 errors
        if (error.response?.status === 401 || error.response?.status === 403) {
          console.log('Auth error during refresh, logging out');
          await logout();
        } else {
          console.log('Non-auth error during refresh, not logging out');
        }
      } else {
        console.log('Network or server error during refresh, not logging out');
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};