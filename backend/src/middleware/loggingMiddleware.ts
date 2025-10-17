// backend/src/middleware/loggingMiddleware.ts
import { Request, Response, NextFunction } from 'express';
import UserLogger from '../utils/userLogger';

interface AuthenticatedRequest extends Request {
  user?: {
    telegram_id: string;
    [key: string]: any;
  };
}

export const loggingMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  const userId = req.user?.telegram_id || req.body?.telegram_id || req.query?.telegram_id;
  
  // Log incoming request
  UserLogger.apiRequest(req, res, 'INCOMING_REQUEST', {
    startTime: new Date(startTime).toISOString()
  });

  // Override res.json to log responses
  const originalJson = res.json;
  res.json = function(data: any) {
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    UserLogger.apiRequest(req, res, 'RESPONSE_SENT', {
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      responseData: res.statusCode >= 400 ? data : 'Success (data omitted for brevity)',
      endTime: new Date(endTime).toISOString()
    });
    
    return originalJson.call(this, data);
  };

  // Override res.status to log error statuses
  const originalStatus = res.status;
  res.status = function(code: number) {
    if (code >= 400) {
      UserLogger.error('HTTP_ERROR_STATUS', {
        statusCode: code,
        path: req.path,
        method: req.method
      }, userId, req);
    }
    return originalStatus.call(this, code);
  };

  next();
};

export const errorLoggingMiddleware = (err: any, req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const userId = req.user?.telegram_id || req.body?.telegram_id || req.query?.telegram_id;
  
  UserLogger.error('UNHANDLED_ERROR', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    body: req.body,
    query: req.query
  }, userId, req);

  // Send error response
  if (!res.headersSent) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  next(err);
};

export default { loggingMiddleware, errorLoggingMiddleware };