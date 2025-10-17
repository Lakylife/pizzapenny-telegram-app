// middleware/rateLimiter.ts
import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';

// General API rate limiter - increased for Telegram Mini App
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // Limit each IP to 5000 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
  // trustProxy configuration handled at app level
  // Skip internal requests and trusted proxies
  skip: (req: Request) => {
    const ip = req.ip || req.connection.remoteAddress;
    return ip === '127.0.0.1' || ip === '::1' || ip?.startsWith('10.') || ip?.startsWith('192.168.');
  }
});

// Strict rate limiter for expensive operations - 50 requests per 15 minutes per IP
export const strictRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests for this operation, please try again later'
  },
  standardHeaders: true,
  // trustProxy configuration handled at app level
  legacyHeaders: false,
  skip: (req: Request) => {
    const ip = req.ip || req.connection.remoteAddress;
    return ip === '127.0.0.1' || ip === '::1' || ip?.startsWith('10.') || ip?.startsWith('192.168.');
  }
});

// Auth rate limiter - increased for Telegram Mini App (temporarily increased)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // Limit each IP to 5000 login attempts per windowMs
  message: {
    success: false,
    message: 'Too many login attempts from this IP, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    const ip = req.ip || req.connection.remoteAddress;
    return ip === '127.0.0.1' || ip === '::1' || ip?.startsWith('10.') || ip?.startsWith('192.168.');
  }
});