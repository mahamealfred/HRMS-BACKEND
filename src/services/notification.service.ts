// src/services/notification.service.ts
import { prisma } from '../app';
import { getIO } from '../socket';
import { logger } from '../utils/logger';

interface NotificationData {
  title: string;
  message: string;
  type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  link?: string;
}

class NotificationService {
  async send(data: {
    userId: string;
    title: string;
    message: string;
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
    link?: string;
  }) {
    try {
      const notification = await prisma.notification.create({
        data: {
          userId: data.userId,
          title: data.title,
          message: data.message,
          type: data.type || 'INFO',
          link: data.link
        }
      });

      // Emit real-time notification via socket
      const io = getIO();
      io.to(`user-${data.userId}`).emit('notification', notification);

      return notification;
    } catch (error) {
      logger.error('Notification sending failed:', error);
      throw error;
    }
  }

  async sendBulk(userIds: string[], data: NotificationData) {
    const notifications = await prisma.notification.createMany({
      data: userIds.map(userId => ({
        userId,
        title: data.title,
        message: data.message,
        type: data.type || 'INFO',
        link: data.link
      }))
    });

    // Emit to each user
    const io = getIO();
    userIds.forEach(userId => {
      io.to(`user-${userId}`).emit('notification', { ...data, userId });
    });

    return notifications;
  }

  async markAsRead(notificationId: string, userId: string) {
    return prisma.notification.update({
      where: {
        id: notificationId,
        userId
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });
  }

  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: {
        userId,
        isRead: false
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });
  }

  async getUserNotifications(userId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.notification.count({
        where: { userId }
      })
    ]);

    const unreadCount = await prisma.notification.count({
      where: {
        userId,
        isRead: false
      }
    });

    return {
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }
}

export const notificationService = new NotificationService();