// utils/logger.ts
import fs from 'fs';
import path from 'path';
import winston from 'winston';

const logDir = path.join(process.cwd(), 'logs');

// Create logs directory if it doesn't exist
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

export interface AuthLog {
  timestamp: string;
  ip: string;
  userAgent: string;
  telegramId?: string;
  username?: string;
  initData?: string;
  error?: string;
  success: boolean;
  message: string;
}

export function logAuth(data: AuthLog) {
  const date = new Date();
  const fileName = `auth-${date.toISOString().split('T')[0]}.log`;
  const filePath = path.join(logDir, fileName);
  
  const logEntry = JSON.stringify({
    ...data,
    timestamp: date.toISOString()
  }) + '\n';
  
  fs.appendFileSync(filePath, logEntry);
  
  // Also log to console in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Auth log:', data);
  }
}

export function logError(error: any, context: string) {
  const date = new Date();
  const fileName = `error-${date.toISOString().split('T')[0]}.log`;
  const filePath = path.join(logDir, fileName);
  
  const logEntry = JSON.stringify({
    timestamp: date.toISOString(),
    context,
    error: error.message || error,
    stack: error.stack,
  }) + '\n';
  
  fs.appendFileSync(filePath, logEntry);
  
  console.error(`Error in ${context}:`, error);
}

// Create a winston logger
export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'pizzapenny-backend' },
  transports: [
    // Write to all logs with level 'info' and below to console
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    // Write all logs with level 'info' and below to combined.log
    new winston.transports.File({ 
      filename: path.join(logDir, 'combined.log')
    }),
    // Write all logs with level 'error' and below to error.log
    new winston.transports.File({ 
      filename: path.join(logDir, 'error.log'), 
      level: 'error' 
    })
  ]
});