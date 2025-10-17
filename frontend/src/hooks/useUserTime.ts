// frontend/src/hooks/useUserTime.ts
import { useAuth } from './useAuth';
import { formatTimeForTimezone, formatDateForUser, formatTimeForUser, detectUserTimezone } from '../utils/timezone';

export const useUserTime = () => {
  const { user } = useAuth();
  const userTimezone = user?.timezone || detectUserTimezone();

  const formatDateTime = (date: Date | string) => {
    return formatTimeForTimezone(date, userTimezone);
  };

  const formatDate = (date: Date | string) => {
    return formatDateForUser(date, userTimezone);
  };

  const formatTime = (date: Date | string) => {
    return formatTimeForUser(date, userTimezone);
  };

  const getUserTimezone = () => {
    return userTimezone;
  };

  return {
    formatDateTime,
    formatDate,
    formatTime,
    timezone: userTimezone,
    getUserTimezone
  };
};