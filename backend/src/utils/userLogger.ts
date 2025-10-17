// backend/src/utils/userLogger.ts
import fs from 'fs';
import path from 'path';

const TARGET_USER_ID = '1029377928';
const LOG_DIR = path.join(__dirname, '../../logs');
const USER_LOG_FILE = path.join(LOG_DIR, `user_${TARGET_USER_ID}.log`);
const GENERAL_LOG_FILE = path.join(LOG_DIR, 'application.log');

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

interface LogEntry {
  timestamp: string;
  level: 'INFO' | 'ERROR' | 'WARN' | 'DEBUG';
  userId?: string;
  action: string;
  details: any;
  endpoint?: string;
  ip?: string;
  userAgent?: string;
}

export class UserLogger {
  private static formatLogEntry(entry: LogEntry): string {
    return `${entry.timestamp} [${entry.level}] ${entry.action}\n` +
           `  User: ${entry.userId || 'N/A'}\n` +
           `  Endpoint: ${entry.endpoint || 'N/A'}\n` +
           `  IP: ${entry.ip || 'N/A'}\n` +
           `  Details: ${JSON.stringify(entry.details, null, 2)}\n` +
           `  UserAgent: ${entry.userAgent || 'N/A'}\n` +
           '---\n';
  }

  private static writeToFile(filePath: string, content: string): void {
    try {
      fs.appendFileSync(filePath, content);
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  static log(
    level: LogEntry['level'], 
    action: string, 
    details: any, 
    userId?: string,
    req?: any
  ): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      userId,
      action,
      details,
      endpoint: req?.originalUrl || req?.url,
      ip: req?.ip || req?.connection?.remoteAddress,
      userAgent: req?.get('User-Agent')
    };

    const logContent = this.formatLogEntry(entry);
    
    // Always log to general file
    this.writeToFile(GENERAL_LOG_FILE, logContent);
    
    // Log target user to special file
    if (userId === TARGET_USER_ID) {
      this.writeToFile(USER_LOG_FILE, `🎯 TARGET USER LOG\n${logContent}`);
      console.log(`🎯 [TARGET USER ${TARGET_USER_ID}] ${action}:`, details);
    }
  }

  static info(action: string, details: any, userId?: string, req?: any): void {
    this.log('INFO', action, details, userId, req);
  }

  static error(action: string, details: any, userId?: string, req?: any): void {
    this.log('ERROR', action, details, userId, req);
  }

  static warn(action: string, details: any, userId?: string, req?: any): void {
    this.log('WARN', action, details, userId, req);
  }

  static debug(action: string, details: any, userId?: string, req?: any): void {
    this.log('DEBUG', action, details, userId, req);
  }

  // Special method for API requests
  static apiRequest(req: any, res: any, action: string, details: any = {}): void {
    const userId = req.user?.telegram_id || req.body?.telegram_id || req.query?.telegram_id;
    
    this.info(`API_REQUEST: ${action}`, {
      ...details,
      method: req.method,
      path: req.path,
      query: req.query,
      body: req.body,
      headers: {
        'content-type': req.get('Content-Type'),
        'authorization': req.get('Authorization') ? 'Bearer ***' : undefined
      }
    }, userId, req);
  }

  // Special method for database operations
  static dbOperation(operation: string, table: string, details: any, userId?: string): void {
    this.info(`DB_OPERATION: ${operation}`, {
      table,
      ...details
    }, userId);
  }

  // Special method for authentication
  static auth(action: string, details: any, userId?: string, req?: any): void {
    this.info(`AUTH: ${action}`, details, userId, req);
  }

  // Special method for staking operations
  static staking(action: string, details: any, userId?: string, req?: any): void {
    this.info(`STAKING: ${action}`, details, userId, req);
  }

  // Special method for farming operations
  static farming(action: string, details: any, userId?: string, req?: any): void {
    this.info(`FARMING: ${action}`, details, userId, req);
  }

  // Get log files for debugging
  static getLogFiles(): { userLog: string, generalLog: string } {
    try {
      const userLog = fs.existsSync(USER_LOG_FILE) 
        ? fs.readFileSync(USER_LOG_FILE, 'utf8').split('\n').slice(-100).join('\n')
        : 'No user logs found';
      
      const generalLog = fs.existsSync(GENERAL_LOG_FILE)
        ? fs.readFileSync(GENERAL_LOG_FILE, 'utf8').split('\n').slice(-200).join('\n')
        : 'No general logs found';

      return { userLog, generalLog };
    } catch (error) {
      return { 
        userLog: `Error reading user log: ${error}`, 
        generalLog: `Error reading general log: ${error}` 
      };
    }
  }

  // Clean old logs (keep last 1000 lines)
  static cleanLogs(): void {
    try {
      [USER_LOG_FILE, GENERAL_LOG_FILE].forEach(file => {
        if (fs.existsSync(file)) {
          const content = fs.readFileSync(file, 'utf8');
          const lines = content.split('\n');
          if (lines.length > 1000) {
            const newContent = lines.slice(-1000).join('\n');
            fs.writeFileSync(file, newContent);
          }
        }
      });
    } catch (error) {
      console.error('Failed to clean logs:', error);
    }
  }
}

export default UserLogger;