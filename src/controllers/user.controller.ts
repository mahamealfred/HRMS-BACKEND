// src/controllers/user.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';
import bcrypt from 'bcryptjs';

export class UserController {
  // Get all users
  async getAllUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const { page = 1, limit = 10, role, isActive, search } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = {};

      if (role) {
        where.role = role;
      }

      if (isActive !== undefined) {
        where.isActive = isActive === 'true';
      }

      if (search) {
        where.OR = [
          { firstName: { contains: search as string, mode: 'insensitive' } },
          { lastName: { contains: search as string, mode: 'insensitive' } },
          { email: { contains: search as string, mode: 'insensitive' } }
        ];
      }

      const [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip,
          take: Number(limit),
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            role: true,
            isActive: true,
            emailVerified: true,
            lastLogin: true,
            createdAt: true,
            updatedAt: true,
            employee: {
              select: {
                id: true,
                employeeId: true,
                department: true,
                position: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }),
        prisma.user.count({ where })
      ]);

      res.json({
        success: true,
        data: users,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get user by ID
  async getUserById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
          isActive: true,
          emailVerified: true,
          lastLogin: true,
          createdAt: true,
          updatedAt: true,
          employee: {
            include: {
              department: true,
              position: true,
              shift: true
            }
          }
        }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      res.json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  // Update user
  async updateUser(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { firstName, lastName, phone, role, isActive } = req.body;

      const existingUser = await prisma.user.findUnique({
        where: { id }
      });

      if (!existingUser) {
        throw new AppError('User not found', 404);
      }

      const updateData: any = {};

      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;
      if (phone !== undefined) updateData.phone = phone;
      if (role !== undefined) updateData.role = role;
      if (isActive !== undefined) updateData.isActive = isActive;

      const user = await prisma.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
          isActive: true,
          emailVerified: true
        }
      });

      logger.info(`User updated: ${id} by user ${req.user.id}`);
      await auditLog('USER_UPDATED', 'User', id, existingUser, updateData, req.ip);

      res.json({
        success: true,
        message: 'User updated successfully',
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  // Reset user password (Admin)
  async resetUserPassword(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 6) {
        throw new AppError('Password must be at least 6 characters long', 400);
      }

      const user = await prisma.user.findUnique({
        where: { id }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);

      await prisma.user.update({
        where: { id },
        data: { password: hashedPassword }
      });

      logger.info(`Password reset for user ${id} by admin ${req.user.id}`);
      await auditLog('PASSWORD_RESET_ADMIN', 'User', id, null, { resetBy: req.user.id }, req.ip);

      res.json({
        success: true,
        message: 'Password reset successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete user
  async deleteUser(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      if (id === req.user.id) {
        throw new AppError('Cannot delete your own account', 400);
      }

      const user = await prisma.user.findUnique({
        where: { id }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      // Check if user has an employee record
      const employee = await prisma.employee.findFirst({
        where: { userId: id }
      });

      // Soft delete employee if exists
      if (employee) {
        await prisma.employee.update({
          where: { id: employee.id },
          data: { deletedAt: new Date() }
        });
      }

      // Deactivate user
      await prisma.user.update({
        where: { id },
        data: { isActive: false }
      });

      logger.info(`User deleted: ${id} by user ${req.user.id}`);
      await auditLog('USER_DELETED', 'User', id, user, null, req.ip);

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get user statistics
  async getUserStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const [totalUsers, activeUsers, byRole] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { isActive: true } }),
        prisma.user.groupBy({
          by: ['role'],
          _count: true
        })
      ]);

      const stats = {
        totalUsers,
        activeUsers,
        inactiveUsers: totalUsers - activeUsers,
        byRole: Object.fromEntries(byRole.map(r => [r.role, r._count]))
      };

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  }
}

export const userController = new UserController();
