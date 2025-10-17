import { useState, useEffect } from 'react';
import { TelegramWebApp } from '../types';

interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export const useTelegram = () => {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [telegramUser, setTelegramUser] = useState<TelegramUser | null>(null);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    
    if (tg) {
      setWebApp(tg);
      
      // Initialize Telegram WebApp
      tg.ready();
      
      // Get user data
      if (tg.initDataUnsafe?.user) {
        setTelegramUser(tg.initDataUnsafe.user);
        console.log('Telegram user data:', tg.initDataUnsafe.user);
      } else {
        console.log('No Telegram user data available');
      }
      
      // Set theme
      if (tg.colorScheme === 'dark') {
        document.documentElement.classList.add('dark');
      }
    } else {
      console.log('Telegram WebApp not available');
    }
  }, []);

  const showMainButton = (text: string, onClick: () => void) => {
    if (webApp) {
      webApp.MainButton.setText(text);
      webApp.MainButton.show();
      webApp.MainButton.onClick(onClick);
    }
  };

  const hideMainButton = () => {
    if (webApp) {
      webApp.MainButton.hide();
    }
  };

  const showBackButton = (onClick: () => void) => {
    if (webApp) {
      webApp.BackButton.show();
      webApp.BackButton.onClick(onClick);
    }
  };

  const hideBackButton = () => {
    if (webApp) {
      webApp.BackButton.hide();
    }
  };

  const closeApp = () => {
    if (webApp) {
      webApp.close();
    }
  };

  return {
    webApp,
    telegramUser,
    showMainButton,
    hideMainButton,
    showBackButton,
    hideBackButton,
    closeApp,
  };
};