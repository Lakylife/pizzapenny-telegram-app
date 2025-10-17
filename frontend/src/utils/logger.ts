// frontend/src/utils/logger.ts
interface LogLevel {
  ERROR: 'error';
  WARN: 'warn';
  INFO: 'info';
  DEBUG: 'debug';
}

const LOG_LEVELS: LogLevel = {
  ERROR: 'error',
  WARN: 'warn', 
  INFO: 'info',
  DEBUG: 'debug'
};

class Logger {
  private isDevelopment = import.meta.env.MODE === 'development';
  private isDebugEnabled = this.isDevelopment || localStorage.getItem('debug') === 'true';

  private shouldLog(level: keyof LogLevel): boolean {
    if (!this.isDevelopment && level === 'DEBUG') return false;
    return this.isDebugEnabled || level === 'ERROR';
  }

  error(...args: any[]): void {
    if (this.shouldLog('ERROR')) {
      console.error('[ERROR]', ...args);
    }
  }

  warn(...args: any[]): void {
    if (this.shouldLog('WARN')) {
      console.warn('[WARN]', ...args);
    }
  }

  info(...args: any[]): void {
    if (this.shouldLog('INFO')) {
      console.info('[INFO]', ...args);
    }
  }

  debug(...args: any[]): void {
    if (this.shouldLog('DEBUG')) {
      console.log('[DEBUG]', ...args);
    }
  }

  // Alias for backward compatibility
  log(...args: any[]): void {
    this.debug(...args);
  }

  // Group logging for better organization
  group(label: string): void {
    if (this.isDebugEnabled) {
      console.group(label);
    }
  }

  groupEnd(): void {
    if (this.isDebugEnabled) {
      console.groupEnd();
    }
  }

  // Enable/disable debug mode
  enableDebug(): void {
    localStorage.setItem('debug', 'true');
    this.isDebugEnabled = true;
    this.info('Debug mode enabled');
  }

  disableDebug(): void {
    localStorage.removeItem('debug');
    this.isDebugEnabled = false;
  }
}

// Export singleton instance
export const logger = new Logger();

// Make logger available globally for debugging
if (typeof window !== 'undefined') {
  (window as any).logger = logger;
}