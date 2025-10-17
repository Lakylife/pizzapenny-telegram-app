import { useState, useEffect } from 'react';
import WebApp from '@twa-dev/sdk';
import { api } from '../utils/api';
import { User } from '../types';

const useTelegramAuth = () => {
  const [telegramUser, setTelegramUser] = useState<any>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authorized, setAuthorized] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUserData = async (userId: number, retryCount = 3, delay = 1000) => {
    try {
      console.log('Fetching user data for ID:', userId);
      const response = await api.get(`/users/${userId}`);
      console.log('User data response:', response.data);
      const userData = response.data;

      if (telegramUser.id === userData.id) {
        const updatedUser: User = {
          ...userData,
          first_name: userData.first_name || telegramUser.first_name,
          last_name: userData.last_name || telegramUser.last_name,
          username: userData.username || telegramUser.username,
          is_premium: userData.is_premium || telegramUser.is_premium,
        };

        setUser(updatedUser);
        WebApp.CloudStorage.setItem('user', JSON.stringify(updatedUser));
        WebApp.CloudStorage.setItem('userTimestamp', JSON.stringify(Date.now()));
        console.log('User data saved to CloudStorage:', updatedUser);
      } else {
        console.error('User ID mismatch:', { telegramId: telegramUser.id, dbId: userData.id });
        setAuthorized(false);
        setError('User verification mismatch.');
      }
    } catch (error: any) {
      console.error('Error fetching user data:', error);
      if (retryCount > 0) {
        console.log(`Retrying in ${delay}ms... (${retryCount} retries left)`);
        await new Promise(res => setTimeout(res, delay));
        await fetchUserData(userId, retryCount - 1, delay * 2);
      } else {
        setError(error.response?.data?.message || 'Failed to load user data after multiple attempts.');
      }
    }
  };

  const retryVerification = async () => {
    setLoading(true);
    setError(null);
    const referralCode = new URLSearchParams(window.location.search).get('start');
    try {
      console.log('Retrying verification with referral code:', referralCode);
      const response = await api.post('/verify', {
        initData: WebApp.initData,
        referralCode,
      });
      console.log('Verification response:', response.data);
      setUser(response.data.user);
      setAuthorized(true);
      WebApp.CloudStorage.setItem('user', JSON.stringify(response.data.user));
      WebApp.CloudStorage.setItem('userTimestamp', JSON.stringify(Date.now()));
      setError(null);
    } catch (error: any) {
      console.error('Error verifying user:', error);
      setError(error.response?.data?.message || 'Failed to verify user.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    WebApp.ready();
    
    const initData = WebApp.initDataUnsafe;
    console.log('WebApp initData:', initData);
    
    if (!initData || !initData.user) {
      console.error('No init data from Telegram');
      setError('No Telegram data available');
      setLoading(false);
      return;
    }

    const telegramUserData = initData.user;
    setTelegramUser(telegramUserData);
    console.log('Telegram user set:', telegramUserData);

    WebApp.CloudStorage.getItem('user', (err, cachedUser) => {
      if (err) {
        console.error('Error getting user from CloudStorage:', err);
        setLoading(false);
        return;
      }

      WebApp.CloudStorage.getItem('userTimestamp', (err, cachedUserTimestamp) => {
        if (err) {
          console.error('Error getting userTimestamp from CloudStorage:', err);
          setLoading(false);
          return;
        }

        const cacheAge = 1000 * 60 * 5; // 5 minut

        if (
          cachedUser &&
          cachedUserTimestamp &&
          Date.now() - JSON.parse(cachedUserTimestamp) < cacheAge
        ) {
          console.log('Using cached user data:', JSON.parse(cachedUser));
          setUser(JSON.parse(cachedUser));
          setAuthorized(true);
          setLoading(false);
        } else {
          const referralCode = new URLSearchParams(window.location.search).get('start');
          console.log('Verifying user with referral code:', referralCode);
          api
            .post('/verify', { initData: WebApp.initData, referralCode })
            .then(response => {
              console.log('Verification successful:', response.data);
              setUser(response.data.user);
              setAuthorized(true);
              WebApp.CloudStorage.setItem('user', JSON.stringify(response.data.user));
              WebApp.CloudStorage.setItem('userTimestamp', JSON.stringify(Date.now()));
            })
            .catch(error => {
              console.error('Error verifying user:', error);
              setError(error.response?.data?.message || 'Failed to load user data.');
            })
            .finally(() => {
              setLoading(false);
            });
        }
      });
    });

    WebApp.expand();

    const preventZoom = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('touchstart', preventZoom, { passive: false });
    document.addEventListener('touchmove', preventZoom, { passive: false });

    return () => {
      document.removeEventListener('touchstart', preventZoom);
      document.removeEventListener('touchmove', preventZoom);
    };
  }, []);

  useEffect(() => {
    if (telegramUser && authorized) {
      fetchUserData(telegramUser.id);
    }
  }, [telegramUser, authorized]);

  return { user, fetchUserData, loading, error, authorized, retryVerification };
};

export default useTelegramAuth;