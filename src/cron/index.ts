// src/cron/index.ts
import { logger } from '../utils/logger';

export function startCronJobs() {
  logger.info('Cron jobs initialized');
  
  // Add cron job schedules here as needed
  // Example:
  // cron.schedule('0 0 * * *', () => {
  //   logger.info('Running daily cron job');
  // });
}
