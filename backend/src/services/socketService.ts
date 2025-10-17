// services/socketService.ts
import { Server } from 'socket.io';

interface SocketUser {
  id: number;
  telegramId: string;
  socketId: string;
}

const connectedUsers = new Map<string, SocketUser>();

// Function to normalize user room format
export function getUserRoom(userId: number): string {
  return `user-${userId}`;
}

export function initializeSocketHandlers(io: Server): void {
  io.use(async (socket, next) => {
    try {
      const userId = socket.handshake.auth.userId;
      const telegramId = socket.handshake.auth.telegramId;

      if (!userId || !telegramId) {
        return next(new Error('Authentication error'));
      }

      const socketUser: SocketUser = {
        id: parseInt(userId),
        telegramId,
        socketId: socket.id
      };

      socket.data.user = socketUser;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUser;
    console.log(`User ${user.id} connected via socket ${socket.id}`);

    // Store connected user
    connectedUsers.set(socket.id, user);

    // Join user's room with consistent format
    const userRoom = getUserRoom(user.id);
    socket.join(userRoom);
    console.log(`User ${user.id} joined room ${userRoom}`);

    // Handle farming events
    socket.on('farming:start', () => {
      socket.emit('farming:started', { success: true });
    });

    socket.on('farming:claim', () => {
      socket.emit('farming:claimed', { amount: 10 });
    });

    // Handle notification acknowledgements
    socket.on('notification:seen', (notificationId: number) => {
      console.log(`User ${user.id} saw notification ${notificationId}`);
      // This could be used to mark notifications as read
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User ${user.id} disconnected from socket ${socket.id}`);
      connectedUsers.delete(socket.id);
    });

    // Error handling
    socket.on('error', (error) => {
      console.error(`Socket error for user ${user.id}:`, error);
    });
  });

  // Broadcast global updates periodically
  setInterval(() => {
    io.emit('global:stats', {
      onlineUsers: connectedUsers.size,
      timestamp: new Date().toISOString()
    });
  }, 30000);
}

export function broadcastToUser(userId: number, event: string, data: any): void {
  const io = (global as any).io as Server;
  if (io) {
    const userRoom = getUserRoom(userId);
    io.to(userRoom).emit(event, data);
  }
}

export function broadcastToAll(event: string, data: any): void {
  const io = (global as any).io as Server;
  if (io) {
    io.emit(event, data);
  }
}

export function sendNotificationToUser(userId: number, notification: any): void {
  // Consistently use notification:new event
  broadcastToUser(userId, 'notification:new', notification);
  
  // Update unread count
  const count = notification?.unreadCount;
  if (count !== undefined) {
    broadcastToUser(userId, 'notification:unreadCount', count);
  }
}

export function broadcastLeaderboardUpdate(data: any): void {
  broadcastToAll('leaderboard:update', data);
}

export function broadcastDailyStatsUpdate(userId: number): void {
  broadcastToUser(userId, 'daily-stats-update', { timestamp: new Date().toISOString() });
}

// Helper to check if a user is online
export function isUserOnline(userId: number): boolean {
  return Array.from(connectedUsers.values()).some(user => user.id === userId);
}

// Helper to get count of online users
export function getOnlineUserCount(): number {
  return connectedUsers.size;
}

// Helper to get all online user IDs
export function getOnlineUserIds(): number[] {
  return Array.from(new Set(Array.from(connectedUsers.values()).map(user => user.id)));
}