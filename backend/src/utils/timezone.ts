// backend/src/utils/timezone.ts
export function formatTimeForTimezone(date: Date | string, timezone: string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  try {
    return dateObj.toLocaleString('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${timezone}, falling back to Europe/Prague`);
    return dateObj.toLocaleString('en-US', {
      timeZone: 'Europe/Prague',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }
}

export function getLocalTimeForUser(userTimezone: string = 'Europe/Prague'): Date {
  return new Date();
}

export function formatDateForUser(date: Date | string, timezone: string = 'Europe/Prague'): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  try {
    return dateObj.toLocaleDateString('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${timezone}, falling back to Europe/Prague`);
    return dateObj.toLocaleDateString('en-US', {
      timeZone: 'Europe/Prague',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  }
}

export function formatTimeForUser(date: Date | string, timezone: string = 'Europe/Prague'): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  try {
    return dateObj.toLocaleTimeString('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    console.warn(`Invalid timezone ${timezone}, falling back to Europe/Prague`);
    return dateObj.toLocaleTimeString('en-US', {
      timeZone: 'Europe/Prague',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch (error) {
    return false;
  }
}