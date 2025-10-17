// frontend/src/utils/timezone.ts
export function detectUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    console.warn('Could not detect timezone, using Europe/Prague as fallback');
    return 'Europe/Prague';
  }
}

export function formatTimeForTimezone(date: Date | string, timezone?: string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const userTimezone = timezone || detectUserTimezone();
  
  try {
    return dateObj.toLocaleString('en-US', {
      timeZone: userTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${userTimezone}, using browser locale`);
    return dateObj.toLocaleString('en-US');
  }
}

export function formatDateForUser(date: Date | string, timezone?: string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const userTimezone = timezone || detectUserTimezone();
  
  try {
    return dateObj.toLocaleDateString('en-US', {
      timeZone: userTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${userTimezone}, using browser locale`);
    return dateObj.toLocaleDateString('en-US');
  }
}

export function formatTimeForUser(date: Date | string, timezone?: string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const userTimezone = timezone || detectUserTimezone();
  
  try {
    return dateObj.toLocaleTimeString('en-US', {
      timeZone: userTimezone,
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${userTimezone}, using browser locale`);
    return dateObj.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

export function getLocalTime(): Date {
  return new Date();
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch (error) {
    return false;
  }
}