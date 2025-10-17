import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import rateLimit from 'express-rate-limit';
import { errorHandler } from './middleware/errorHandler';
import { autoProcessLevelRewards } from './middleware/autoProcessRewards';
import { loggingMiddleware, errorLoggingMiddleware } from './middleware/loggingMiddleware';
import { router } from './routes';
import { setupWebSocketHandlers } from './websocket/handlers';
import { bot, setupWebhook } from './telegram-bot';
import { monitorQueries, queryMonitorMiddleware } from './middleware/queryMonitor';
import { getValidatorsByUserId } from './services/validatorService';
import UserLogger from './utils/userLogger';

dotenv.config();

monitorQueries();

export const app = express();

app.set('trust proxy', 1); // Trust only the first proxy (e.g., Nginx)

const httpServer = createServer(app);

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'https://pizzapenny.com',
  'https://www.pizzapenny.com',
  'https://mini.pizzapenny.com',
  process.env.FRONTEND_URL,
].filter(Boolean);

export const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  })
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-telegram-init-data'],
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Enhanced logging middleware
app.use(loggingMiddleware);

// Rate limiting for login endpoint
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 attempts per IP
  message: 'Too many login attempts, please try again later',
  keyGenerator: (req) => {
    const forwarded = req.get('X-Forwarded-For')?.split(',')[0].trim();
    return forwarded || req.ip;
  },
});
app.post('/api/auth/login', loginLimiter);

// Validator endpoint
app.get('/api/validators/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const validators = await getValidatorsByUserId(userId);
    return res.json({ success: true, validators });
  } catch (error) {
    console.error('Error fetching validators:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

const TELEGRAM_WEBHOOK_PATH = process.env.TELEGRAM_WEBHOOK_PATH || '/telegram-webhook';
app.post(TELEGRAM_WEBHOOK_PATH, (req, res) => {
  console.log('Received webhook from Telegram');
  bot.processUpdate(req.body);
  res.sendStatus(200);
});

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (TELEGRAM_BOT_TOKEN) {
  setupWebhook();
}

app.use(queryMonitorMiddleware);

// DISABLED: Auto level rewards middleware
// app.use('/api', autoProcessLevelRewards);

app.use('/api', router);
app.use('/api/v1', router);

setupWebSocketHandlers(io);

// Enhanced error logging middleware
app.use(errorLoggingMiddleware);
app.use(errorHandler);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Debug endpoint for logs (only in development)
app.get('/debug/logs', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Not available in production' });
  }
  
  try {
    const logs = UserLogger.getLogFiles();
    res.json({
      success: true,
      logs: {
        targetUser: logs.userLog,
        general: logs.generalLog
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get logs' });
  }
});

app.post('/telegram-webhook', express.raw({ type: 'application/json' }), (req, res) => {
  try {
    const body = JSON.parse(req.body.toString());
    console.log('[TELEGRAM WEBHOOK] Received:', JSON.stringify(body, null, 2));
    bot.processUpdate(body);
    res.status(200).send('OK');
  } catch (error) {
    console.error('[TELEGRAM WEBHOOK] Error processing update:', error);
    res.status(500).send('Error');
  }
});

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'pizzapenny-backend',
    timestamp: new Date().toISOString(),
    message: 'API is running',
  });
});

export { httpServer };