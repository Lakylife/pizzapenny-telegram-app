import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import WebApp from '@twa-dev/sdk';
//import { api } from '../utils/api';

const TelegramLogin: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const authenticateWithTelegram = async () => {
      console.log('Starting Telegram authentication...');
      console.log('WebApp available:', !!WebApp);
      
      try {
        // Don't clear token - we want to reuse it if it exists
        const existingToken = localStorage.getItem('authToken');
        if (existingToken) {
          console.log('Found existing token, using it directly');
          // Use replace to avoid history pollution
          navigate('/', { replace: true });
          return;
        }
        
        // Make sure there are no pending API requests (commented out - modern axios doesn't have CancelToken)
        // api.CancelToken && api.CancelToken.source().cancel('Authentication restart');
        
        // Delay slightly to ensure UI is ready
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Kontrola, zda jsme v Telegram WebApp prostředí
        if (!WebApp.initData || WebApp.initData === '') {
          console.warn('Telegram WebApp not available or empty initData');
          
          // In development, allow access with fake data
          if (import.meta.env.DEV || import.meta.env.MODE === 'development') {
            console.log('Development mode: using fake Telegram data');
            const fakeTelegramData = {
              id: 123456789,
              telegram_id: '123456789',
              username: 'testuser',
              first_name: 'Test',
              last_name: 'User',
              is_premium: false,
              init_data: null,
              referral_code: null
            };
            
            await login(fakeTelegramData);
            navigate('/', { replace: true });
            return;
          }
          
          setError('This application can only be used via Telegram.');
          setLoading(false);
          return; // Ukončit funkci úplně
        }
        
        // Telegram autentizace
        WebApp.ready();
        await new Promise(resolve => setTimeout(resolve, 300));

        // Příprava dat pro autentizaci
        const referralCode = new URLSearchParams(window.location.search).get('start');
        const telegramData = {
          id: WebApp.initDataUnsafe.user?.id || '',
          telegram_id: WebApp.initDataUnsafe.user?.id?.toString() || '',
          username: WebApp.initDataUnsafe.user?.username || `user${Date.now()}`,
          first_name: WebApp.initDataUnsafe.user?.first_name || '',
          last_name: WebApp.initDataUnsafe.user?.last_name || '',
          is_premium: WebApp.initDataUnsafe.user?.is_premium || false,
          init_data: WebApp.initData,
          referral_code: referralCode
        };

        console.log('Sending Telegram data to /auth/login:', telegramData);

        // Volání autentizačního endpointu se všemi potřebnými daty
        await login(telegramData);
        console.log('Login successful, waiting briefly before navigation');
        
        // Add a small delay to ensure the token is properly saved
        await new Promise(resolve => setTimeout(resolve, 800));
        
        // Only verify token exists if we're still on login page
        if (window.location.pathname.includes('/login')) {
          try {
            const savedToken = localStorage.getItem('authToken');
            console.log('Navigation check - token in storage:', savedToken ? 'Found' : 'Not found');
            
            if (!savedToken) {
              // Don't try to recover, just proceed with navigation
              console.warn('Token not found before navigation, but proceeding anyway');
            }
          } catch (storageError) {
            console.error('Error checking localStorage before navigation:', storageError);
          }
        } else {
          console.log('Already navigated away from login page, skipping token check');
        }
        
        console.log('Proceeding with navigation');
        
        // Navigate with state containing auth info as backup
        navigate('/', {
          state: {
            authenticated: true,
            timestamp: Date.now()
          }
        });
      } catch (error: any) {
        console.error('Authentication failed:', error);
        console.error('Error details:', {
          message: error.message,
          response: error.response?.data,
          config: error.config
        });
        setError(error.response?.data?.message || error.message || 'Authentication failed');
      } finally {
        setLoading(false);
      }
    };

    authenticateWithTelegram();
  }, [login, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-96 h-96 bg-cyan-400/10 rounded-full blur-3xl animate-pulse"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
      
      <div className="relative bg-gradient-to-br from-gray-900/90 via-purple-900/30 to-gray-900/90 border border-cyan-500/30 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center max-w-sm">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-purple-500/5 to-cyan-500/5 rounded-3xl animate-gradient-shift"></div>
        
        <div className="relative">
          <img 
            src="/logotype.png" 
            alt="PizzaPenny" 
            className="w-40 h-auto mx-auto mb-6"
          />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent mb-4">
            Welcome to PizzaPenny
          </h1>
          <p className="text-gray-300 mb-8">
            {loading ? 'Authenticating...' : (error ? `Error: ${error}` : 'Ready')}
          </p>
          
          {/* Info message */}
          <div className="text-xs text-gray-500 mt-4">
            <p>Please use this app only from within Telegram</p>
            <p>Environment: {import.meta.env.MODE}</p>
          </div>
          {loading && (
            <div className="relative inline-block">
              <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-xl animate-pulse"></div>
              <div className="relative animate-spin rounded-full h-16 w-16 border-t-3 border-b-3 border-cyan-500 mx-auto mb-4"></div>
            </div>
          )}
          
          {error && (
            <div>
              <button
                onClick={() => window.location.reload()}
                className="mt-6 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-full font-bold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-purple-500/40"
              >
                Retry Authentication
              </button>
              <a
                href="https://t.me/pizzapenybot"
                className="mt-4 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-full text-sm transition-all duration-300 block text-center"
              >
                Open in Telegram
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TelegramLogin;