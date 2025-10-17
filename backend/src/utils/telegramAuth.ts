import crypto from 'crypto';
import { logError } from './logger';

export function verifyTelegramWebAppData(initData: string): boolean {
  if (!initData) {
    console.error('No initData provided for Telegram verification');
    return false;
  }

  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error('TELEGRAM_BOT_TOKEN is not configured in environment variables');
      return false;
    }

    // Parse params
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');

    if (!hash) {
      console.error('No hash found in initData', { initData });
      return false;
    }

    // Create check string
    const params: string[] = [];
    urlParams.forEach((value, key) => {
      if (key !== 'hash') {
        params.push(`${key}=${value}`);
      }
    });

    if (params.length === 0) {
      console.error('No valid parameters found in initData', { initData });
      return false;
    }

    const checkString = params.sort().join('\n');

    // Calculate hash
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');

    const isValid = calculatedHash === hash;

    if (!isValid) {
      console.error('Telegram hash verification failed', {
        initData,
        calculatedHash,
        providedHash: hash,
      });
    }

    return isValid;
  } catch (error) {
    logError(error, `verifyTelegramWebAppData: Invalid initData: ${initData}`);
    return false;
  }
}

export function parseTelegramInitData(initData: string): any {
  try {
    const urlParams = new URLSearchParams(initData);
    const user = urlParams.get('user');

    if (user) {
      return JSON.parse(user);
    }

    console.warn('No user data found in initData', { initData });
    return null;
  } catch (error) {
    logError(error, `parseTelegramInitData: Invalid initData: ${initData}`);
    return null;
  }
}