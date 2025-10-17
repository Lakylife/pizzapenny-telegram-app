// server.ts
import { app, io } from './app';
import { createServer } from 'http';
import dotenv from 'dotenv';
import { challengeNotificationService } from './services/challengeNotificationService';
import { runMigrations } from './utils/db-migration';
import { blockchainVerificationService } from './services/verifyBlockchainTransactions';
import BridgeConfirmationService from './services/bridgeConfirmationService';
import { logger } from './utils/logger';
import UserLogger from './utils/userLogger';
import { getUserRoom } from './services/socketService';
import { startCleanupService } from './services/cleanupService';
import { setupWebhook } from './telegram-bot';

// Load environment variables
dotenv.config();

// Critical process error handlers to prevent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Promise Rejection at:', promise, 'reason:', reason);
  logger.error('Unhandled Promise Rejection', { reason, promise: promise.toString() });
  UserLogger.error('UNHANDLED_PROMISE_REJECTION', { reason, promise: promise.toString() });
  // Don't exit process for unhandled rejections - just log them
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  UserLogger.error('UNCAUGHT_EXCEPTION', { error: error.message, stack: error.stack });
  // Don't exit process immediately - let PM2 handle it
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

// PIZZA GAME DEBUG - Add startup message
console.log('='.repeat(100));
console.log('🍕 PIZZA PENNY BACKEND SERVER STARTING WITH PIZZA GAME FIXES! 🍕');
console.log('Server timestamp:', new Date().toISOString());
console.log('='.repeat(100));

// Run database migrations
runMigrations();

// Create HTTP server
const httpServer = createServer(app);

// Attach Socket.io to the server
io.attach(httpServer);

// Temporarily disabled to fix database connection issues
// Initialize challenge notifications
// logger.info('Starting challenge notification scheduler...');
// challengeNotificationService.scheduleChallengeNotifications();
// logger.info('Challenge notification scheduler started');

// Setup periodic blockchain verification for presale payments
// const verificationInterval = blockchainVerificationService.setupPeriodicVerification(5); // every 5 minutes
// logger.info('Blockchain verification service started');

// Start bridge confirmation service
const bridgeConfirmationService = BridgeConfirmationService.getInstance();
bridgeConfirmationService.start(30000); // Check every 30 seconds
logger.info('Bridge confirmation service started');

// Start cleanup service for old game sessions
startCleanupService();
logger.info('Game session cleanup service started');

logger.info('Scheduled services: Bridge confirmations and cleanup enabled, others temporarily disabled to fix DB connection pool');

// Socket.io basic handlers with proper cleanup
io.on('connection', (socket) => {
  const userId = socket.handshake.auth?.userId;
  logger.info(`User connected: ${socket.id} ${userId ? `(userId: ${userId})` : ''}`);
  
  // Store intervals and timeouts for cleanup
  const socketIntervals: NodeJS.Timeout[] = [];
  const socketTimeouts: NodeJS.Timeout[] = [];
  
  // Join user to their room if authenticated
  if (userId) {
    const userRoom = getUserRoom(userId);
    socket.join(userRoom);
    logger.info(`User ${userId} joined room ${userRoom}`);
  }
  
  // Basic handlers for backward compatibility
  socket.on('farming:start', () => {
    socket.emit('farming:started', { success: true });
  });
  
  socket.on('farming:claim', () => {
    socket.emit('farming:claimed', { amount: 10 });
  });
  
  // Proper disconnect handler with cleanup
  socket.on('disconnect', () => {
    logger.info(`User disconnected: ${socket.id}`);
    
    // Clear all intervals and timeouts for this socket
    socketIntervals.forEach(interval => {
      clearInterval(interval);
    });
    socketTimeouts.forEach(timeout => {
      clearTimeout(timeout);
    });
    
    // Clear arrays
    socketIntervals.length = 0;
    socketTimeouts.length = 0;
  });

  // Connection timeout handler
  const connectionTimeout = setTimeout(() => {
    if (socket.connected) {
      logger.warn(`Socket ${socket.id} connection timeout - disconnecting`);
      socket.disconnect();
    }
  }, 300000); // 5 minutes timeout
  
  socketTimeouts.push(connectionTimeout);
});

// Start server
const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  
  // Setup Telegram bot webhook after server starts
  if (process.env.TELEGRAM_BOT_TOKEN) {
    console.log('Setting up Telegram bot webhook...');
    setupWebhook();
  } else {
    console.error('TELEGRAM_BOT_TOKEN not found in environment variables');
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received. Cleaning up services...');
  
  // Stop scheduled services
  challengeNotificationService.stopChallengeNotifications();
  bridgeConfirmationService.stop();
  
  // Close HTTP server
  httpServer.close(() => {
    logger.info('HTTP server closed');
  });
  
  // Force exit after timeout
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received. Cleaning up services...');
  
  // Stop scheduled services
  challengeNotificationService.stopChallengeNotifications();
  bridgeConfirmationService.stop();
  
  // Close HTTP server
  httpServer.close(() => {
    logger.info('HTTP server closed');
  });
  
  // Force exit after timeout
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
});

export default app;