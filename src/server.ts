// src/server.ts
import app from './app';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { prisma } from './app';
import { logger } from './utils/logger';
import { redisClient } from './config/redis';
import { initializeSocket } from './socket';
import { startCronJobs } from './cron';

const PORT = process.env.PORT || 5000;

const server = createServer(app);

// Socket.io setup for real-time notifications
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
  }
});

initializeSocket(io);

// Start server
server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Health check: http://localhost:${PORT}/health`);
  
  // Connect to Redis
  redisClient.connect().then(() => {
    logger.info('Redis connected');
  }).catch((err: Error) => {
    logger.error('Redis connection failed:', err);
  });

  // Start cron jobs
  startCronJobs();
});

// Graceful shutdown
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

async function gracefulShutdown() {
  logger.info('Received shutdown signal, closing connections...');
  
  server.close(async () => {
    logger.info('HTTP server closed');
    
    await prisma.$disconnect();
    logger.info('Database connection closed');
    
    await redisClient.quit();
    logger.info('Redis connection closed');
    
    process.exit(0);
  });
}