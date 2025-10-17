import axios from 'axios';
import { OfflineManager } from './offlineManager';

// V reálném prostředí bychom toto určili na základě aktuálního prostředí
// Pro Telegram WebApp používáme relativní URL, které fungují s jakoukoli doménou
// IMPORTANT: Local backend is running and working, use it for both dev and prod
const isProduction = import.meta.env.PROD;
const API_BASE_URL = '/api';  // Always use relative path so nginx can proxy to backend

// Konfigurační parametry pro throttling a cachování
const API_CONFIG = {
  // Minimální interval mezi požadavky na stejný endpoint v ms
  throttleInterval: 500, // Reduced from 2000ms to 500ms
  // Sledované endpointy - které budou podléhat throttlingu a cachování
  // Klíč je začátek URL cesty, hodnota je doba expirace cache v ms
  trackedEndpoints: {
    '/user/profile': 10 * 1000, // 10 sekund (kratší kvůli změnám balance)
    '/farming/status': 15 * 1000, // 15 sekund
    '/stats/': 5 * 60 * 1000, // 5 minut
    // '/notifications': 5 * 60 * 1000, // DISABLED - no cache for notifications
    '/tasks': 5 * 60 * 1000, // 5 minut
    '/achievements': 60 * 60 * 1000, // 60 minut
    '/activity': 60 * 1000, // 1 minuta
  } as Record<string, number>,
};

// Sledování posledních požadavků pro throttling
const lastRequests: Record<string, number> = {};
// Cache pro odpovědi
const responseCache: Record<string, { data: any; expiry: number }> = {};

// Clear notifications cache on load to fix any cached empty arrays
if (typeof window !== 'undefined') {
  Object.keys(responseCache).forEach(key => {
    if (key.includes('/notifications')) {
      delete responseCache[key];
    }
  });
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 60000, // Increased to 60 seconds default timeout
});

// Funkce pro kontrolu, zda má být požadavek throttlován
const shouldThrottle = (url: string): boolean => {
  // Získat endpoint bez query parametrů
  const parsedUrl = new URL(url, window.location.origin);
  const endpoint = parsedUrl.pathname.replace(API_BASE_URL, '');
  
  // Kontrola, zda endpoint podléhá throttlingu
  const matchingEndpoint = Object.keys(API_CONFIG.trackedEndpoints).find(
    (key) => endpoint.startsWith(key)
  );
  
  if (!matchingEndpoint) return false;
  
  const now = Date.now();
  const lastRequest = lastRequests[endpoint] || 0;
  
  // Pokud uplynulo méně než throttleInterval, měli bychom throttlovat
  return now - lastRequest < API_CONFIG.throttleInterval;
};

// Funkce pro získání dat z cache
const getFromCache = (url: string): any | null => {
  // Získat endpoint bez query parametrů
  const parsedUrl = new URL(url, window.location.origin);
  const endpoint = parsedUrl.pathname.replace(API_BASE_URL, '');
  
  // Kontrola, zda endpoint podléhá cachování
  const matchingEndpoint = Object.keys(API_CONFIG.trackedEndpoints).find(
    (key) => endpoint.startsWith(key)
  );
  
  if (!matchingEndpoint) return null;
  
  const cacheKey = url;
  const cachedResponse = responseCache[cacheKey];
  
  if (!cachedResponse) return null;
  
  // Kontrola expirace
  if (Date.now() > cachedResponse.expiry) {
    // Expirovalo, vymazat z cache
    delete responseCache[cacheKey];
    return null;
  }
  
  // Using cached response (removed verbose logging)
  return cachedResponse.data;
};

// Funkce pro uložení do cache
const saveToCache = (url: string, data: any): void => {
  // Získat endpoint bez query parametrů
  const parsedUrl = new URL(url, window.location.origin);
  const endpoint = parsedUrl.pathname.replace(API_BASE_URL, '');
  
  // Kontrola, zda endpoint podléhá cachování
  const matchingEndpoint = Object.keys(API_CONFIG.trackedEndpoints).find(
    (key) => endpoint.startsWith(key)
  );
  
  if (!matchingEndpoint) return;
  
  const expiry = Date.now() + API_CONFIG.trackedEndpoints[matchingEndpoint];
  const cacheKey = url;
  
  responseCache[cacheKey] = {
    data,
    expiry,
  };
  
  // Zaznamenat poslední požadavek pro throttling
  lastRequests[endpoint] = Date.now();
  
  // Cached response (removed verbose logging)
};

// Request interceptor pro přidání auth tokenu a zpracování cache
api.interceptors.request.use(
  async (config) => {
    // Add a special flag for login request to avoid potential auth loops
    const isLoginRequest = config.url?.includes('/auth/login');
    
    // Přidat token k požadavku (except for login request)
    if (!isLoginRequest) {
      const token = localStorage.getItem('authToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    // Increase timeout for farming/claim endpoint
    if (config.url?.includes('/farming/claim')) {
      config.timeout = 120000; // 120 seconds for farming claim
    }
    
    // Increase timeout for pizza game end
    if (config.url?.includes('/games/pizza/end')) {
      config.timeout = 60000; // 60 seconds for pizza game end
    }
    
    // Increase timeout for auth/login endpoint
    if (config.url?.includes('/auth/login')) {
      config.timeout = 90000; // 90 seconds for auth login
    }
    
    // Increase timeout for user/profile endpoint
    if (config.url?.includes('/user/profile')) {
      config.timeout = 45000; // 45 seconds for profile
    }
    
    // Add timestamp to auth-related requests to prevent caching
    if (config.url?.includes('/auth/') || config.url?.includes('/user/profile')) {
      const timeParam = `_t=${Date.now()}`;
      config.url = config.url + (config.url.includes('?') ? '&' : '?') + timeParam;
    }
    
    // Zkontrolovat, zda je požadavek GET a mohl by být cachován
    if (config.method?.toLowerCase() === 'get' && config.url) {
      // Skip cache for auth-related requests
      if (!config.url.includes('/auth/') && !config.url.includes('/user/profile')) {
        // Kontrola cache
        const cachedData = getFromCache(config.url);
        if (cachedData) {
          // Pokud máme data v cache a neměli bychom throttlovat,
          // stále provedeme požadavek v pozadí pro aktuální data
          if (!shouldThrottle(config.url)) {
            // Normálně pokračovat s požadavkem - aktualizujeme cache
            return config;
          }
          
          // Pokud máme data v cache a měli bychom throttlovat,
          // vrátíme cached data a přerušíme požadavek
          console.log(`[API Throttle] Throttling request to ${config.url}`);
          
          // Vytvořit adaptér, který vrací cached data
          const cachedAdapter = () => {
            return Promise.resolve({
              data: cachedData,
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
              request: {},
            });
          };
          
          // Nahradit adaptér našim, který vrací cached data
          config.adapter = cachedAdapter;
        }
      }
    }
    
    // Kontrola offline stavu
    if (!navigator.onLine) {
      console.log(`[API Offline] Device is offline, checking if request can be queued`);
      
      // Pokud jde o akci (POST, PUT, DELETE), přidat do offline queue
      if (config.method && ['post', 'put', 'delete'].includes(config.method.toLowerCase())) {
        // Uložit do offline fronty
        OfflineManager.queueAction({
          type: config.url || 'unknown',
          action: config.method.toLowerCase(),
          data: config.data,
        });
        
        console.log(`[API Offline] Queued ${config.method} request to ${config.url}`);
        
        // Vytvořit simulovanou odpověď pro offline režim
        return Promise.reject({
          isOfflineQueued: true,
          config,
          message: 'Request queued for offline mode',
        });
      }
      
      // Pro GET požadavky se pokusit vrátit cached data, pokud jsou dostupná
      if (config.method?.toLowerCase() === 'get' && config.url) {
        const cachedData = getFromCache(config.url);
        if (cachedData) {
          console.log(`[API Offline] Using cached data for ${config.url}`);
          
          // Vytvořit adaptér, který vrací cached data
          const cachedAdapter = () => {
            return Promise.resolve({
              data: cachedData,
              status: 200,
              statusText: 'OK (Cached)',
              headers: {},
              config,
              request: {},
            });
          };
          
          // Nahradit adaptér našim, který vrací cached data
          config.adapter = cachedAdapter;
        }
      }
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Function to clear cache for specific endpoints
export const clearCache = (endpointPattern: string) => {
  Object.keys(responseCache).forEach(key => {
    if (key.includes(endpointPattern)) {
      delete responseCache[key];
      // Removed excessive logging for cache clears
    }
  });
};

// Response interceptor pro zpracování chyb a cachování
api.interceptors.response.use(
  (response) => {
    // Pro GET požadavky ukládat do cache
    if (response.config.method?.toLowerCase() === 'get' && response.config.url) {
      saveToCache(response.config.url, response.data);
    }
    
    // Clear user profile cache after balance-affecting operations
    if (response.config.method?.toLowerCase() === 'post' && response.config.url) {
      if (response.config.url.includes('/staking/create') || 
          response.config.url.includes('/farming/claim') ||
          response.config.url.includes('/games/') ||
          response.config.url.includes('/tokens/transfer')) {
        clearCache('/user/profile');
        clearCache('/farming/status');
      }
    }
    
    return response;
  },
  async (error) => {
    // Kontrola, zda jde o offline queued požadavek
    if (error.isOfflineQueued) {
      return Promise.resolve({
        data: { success: true, message: 'Queued for offline processing' },
        status: 202,
        statusText: 'Accepted for offline processing',
        headers: {},
        config: error.config,
      });
    }
    
    // Only proceed with error handling if there is a response
    // Network errors shouldn't automatically log out the user
    if (!error.response) {
      console.error('Network error:', error.message || 'Connection failed');
      return Promise.reject(error);
    }
    
    // Handle different error status codes
    switch (error.response.status) {
      case 401: // Unauthorized
        // Avoid login loops by checking the current URL
        if (!window.location.pathname.includes('/login')) {
          console.log('Auth error - redirecting to login');
          localStorage.removeItem('authToken');
          
          // Don't use href directly as it causes history state issues
          setTimeout(() => {
            // Use replace instead of href to avoid adding to history
            window.location.replace('/login');
          }, 300);
        }
        break;
      
      case 429: // Too Many Requests
        const message = error.response?.data?.message || 'Too many requests. Please try again later.';
        console.warn('Rate limit error:', message);
        // No retry for rate limit - just show error
        break;
      
      case 502: // Bad Gateway
      case 503: // Service Unavailable
      case 504: // Gateway Timeout
        console.warn(`Server error (${error.response.status}): ${error.response?.data?.message || 'Service temporarily unavailable'}`);
        // Similar retry logic as for rate limiting
        const serverRetryCount = error.config._serverRetryCount || 0;
        const serverMaxRetries = 2;
        
        if (serverRetryCount < serverMaxRetries) {
          error.config._serverRetryCount = serverRetryCount + 1;
          
          const serverRetryDelay = 2000 * (serverRetryCount + 1);
          console.log(`Server error, retrying (${serverRetryCount + 1}/${serverMaxRetries}) after ${serverRetryDelay}ms delay`);
          
          await new Promise(resolve => setTimeout(resolve, serverRetryDelay));
          
          try {
            return await api.request(error.config);
          } catch (retryError) {
            console.error('Retry after server error failed:', retryError);
            return Promise.reject(retryError);
          }
        }
        break;
    }
    
    return Promise.reject(error);
  }
);

// Event pro signalizaci změn online stavu
export const onlineStatusChange = new EventTarget();

// Funkce pro zpracování offline fronty
export const syncOfflineQueue = async () => {
  if (!navigator.onLine) return;
  
  try {
    // Check for token first
    const token = localStorage.getItem('authToken');
    if (!token) {
      console.log('[API] No auth token available, skipping offline sync');
      return;
    }
    
    const pendingActions = OfflineManager.getPendingActions();
    if (pendingActions.length === 0) return;
    
    console.log(`[API] Processing ${pendingActions.length} offline actions`);
    
    // Zpracování pendingActions v pořadí, podle timestamp
    const sortedActions = [...pendingActions].sort((a, b) => a.timestamp - b.timestamp);
    
    for (const action of sortedActions) {
      try {
        const [type, actionType] = action.type.split('_');
        const endpoint = type;
        
        console.log(`[API] Processing offline action: ${actionType} ${endpoint}`);
        
        // Add retry mechanism for offline actions
        let retryCount = 0;
        const maxRetries = 2;
        let success = false;
        
        while (retryCount <= maxRetries && !success) {
          try {
            if (actionType === 'post') {
              await api.post(endpoint, action.data);
            } else if (actionType === 'put') {
              await api.put(endpoint, action.data);
            } else if (actionType === 'delete') {
              await api.delete(endpoint, { data: action.data });
            }
            
            // Mark as successful
            success = true;
          } catch (err) {
            retryCount++;
            if (retryCount <= maxRetries) {
              // Wait before retrying
              const delay = 1000 * retryCount;
              console.log(`[API] Retry ${retryCount}/${maxRetries} for offline action in ${delay}ms`);
              await new Promise(resolve => setTimeout(resolve, delay));
            } else {
              throw err; // Rethrow after all retries fail
            }
          }
        }
        
        if (success) {
          // Odstranit úspěšně zpracovanou akci
          OfflineManager.removePendingAction(action.id);
        }
      } catch (error) {
        console.error(`[API] Failed to process offline action`, error, action);
        // Nechat akci ve frontě, zkusíme později
      }
    }
    
    // Vyčistit frontu, pokud vše proběhlo úspěšně
    if (OfflineManager.getPendingActions().length === 0) {
      console.log('[API] All offline actions processed successfully');
      OfflineManager.updateLastSyncTime();
    }
    
    // Oznámit, že došlo ke změně
    onlineStatusChange.dispatchEvent(new CustomEvent('sync'));
  } catch (error) {
    console.error('[API] Error processing offline queue:', error);
  }
};

// Posluchač pro online/offline události
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[API] Device is now online, syncing...');
    syncOfflineQueue();
    onlineStatusChange.dispatchEvent(new CustomEvent('online'));
  });
  
  window.addEventListener('offline', () => {
    console.log('[API] Device is now offline');
    onlineStatusChange.dispatchEvent(new CustomEvent('offline'));
  });
  
  // Spustit synchronizaci při startu, pokud je online
  if (navigator.onLine) {
    syncOfflineQueue();
  }
}

export default api;