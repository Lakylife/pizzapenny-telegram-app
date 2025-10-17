// middleware/queryMonitor.ts
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

interface QueryTiming {
  query: string;
  duration: number;
  params: any[];
  timestamp: Date;
}

const slowQueries: QueryTiming[] = [];
const SLOW_QUERY_THRESHOLD = 100; // milliseconds

export function monitorQueries() {
  // Hook into the database query execution
  const originalExecuteQuery = require('../config/database').executeQuery;
  
  require('../config/database').executeQuery = async function(query: string, params: any[] = []) {
    const startTime = Date.now();
    
    try {
      const result = await originalExecuteQuery(query, params);
      const duration = Date.now() - startTime;
      
      // Log slow queries
      if (duration > SLOW_QUERY_THRESHOLD) {
        const timing: QueryTiming = {
          query: query.replace(/\s+/g, ' ').trim(),
          duration,
          params: params.slice(0, 10), // Limit params for logging
          timestamp: new Date()
        };
        
        slowQueries.push(timing);
        
        // Keep only last 100 slow queries
        if (slowQueries.length > 100) {
          slowQueries.shift();
        }
        
        logger.warn('Slow query detected', {
          query: timing.query.substring(0, 200) + '...',
          duration: `${duration}ms`,
          threshold: `${SLOW_QUERY_THRESHOLD}ms`
        });
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error('Query error', {
        query: query.substring(0, 200) + '...',
        duration: `${duration}ms`,
        error
      });
      throw error;
    }
  };
}

// Middleware to add query monitoring info to response headers (dev only)
export function queryMonitorMiddleware(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  
  // Override res.json to add timing info
  const originalJson = res.json.bind(res);
  res.json = function(body: any) {
    const totalTime = Date.now() - startTime;
    
    // Add timing header
    res.setHeader('X-Response-Time', `${totalTime}ms`);
    
    // In development, add slow query count
    if (process.env.NODE_ENV !== 'production') {
      const recentSlowQueries = slowQueries.filter(
        q => q.timestamp.getTime() > Date.now() - 60000 // Last minute
      );
      res.setHeader('X-Slow-Queries', recentSlowQueries.length.toString());
    }
    
    return originalJson(body);
  };
  
  next();
}

// Endpoint to get slow query report (admin only)
export function getSlowQueryReport(req: Request, res: Response) {
  // TODO: Add admin authentication check here
  
  const report = {
    threshold: SLOW_QUERY_THRESHOLD,
    count: slowQueries.length,
    queries: slowQueries
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 20)
      .map(q => ({
        query: q.query.substring(0, 500),
        duration: `${q.duration}ms`,
        timestamp: q.timestamp
      }))
  };
  
  res.json(report);
}