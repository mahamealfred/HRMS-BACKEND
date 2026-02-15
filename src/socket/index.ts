// src/socket/index.ts
import { Server } from 'socket.io';
import { logger } from '../utils/logger';

let io: Server;

export function initializeSocket(socketServer: Server) {
  io = socketServer;
  setupSocketHandlers(io);
  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
}

export function setupSocketHandlers(io: Server) {
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });

    // Add more socket event handlers here as needed
  });
}

export { io };
