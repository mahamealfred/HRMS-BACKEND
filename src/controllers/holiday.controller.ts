// src/controllers/holiday.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class HolidayController {
  // Create holiday
  async createHoliday(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { name, date, year, type, isRecurring, description, applicableTo } = req.body;

      const holiday = await prisma.holiday.create({
        data: {
          name,
          date: new Date(date),
          year: year || new Date(date).getFullYear(),
          type,
          isRecurring,
          description,
          applicableTo,
          createdBy: req.user.id
        }
      });

      logger.info(`Holiday created: ${name} by user ${req.user.id}`);
      await auditLog('HOLIDAY_CREATED', 'Holiday', holiday.id, null, { name, date }, req.ip);

      res.status(201).json({
        success: true,
        message: 'Holiday created successfully',
        data: holiday
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all holidays
  async getAllHolidays(req: Request, res: Response, next: NextFunction) {
    try {
      const { year, type, page = 1, limit = 50 } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = {};

      if (year) {
        where.year = Number(year);
      }

      if (type) {
        where.type = type;
      }

      const [holidays, total] = await Promise.all([
        prisma.holiday.findMany({
          where,
          skip,
          take: Number(limit),
          orderBy: { date: 'asc' }
        }),
        prisma.holiday.count({ where })
      ]);

      res.json({
        success: true,
        data: holidays,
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

  // Get holiday by ID
  async getHolidayById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const holiday = await prisma.holiday.findUnique({
        where: { id }
      });

      if (!holiday) {
        throw new AppError('Holiday not found', 404);
      }

      res.json({
        success: true,
        data: holiday
      });
    } catch (error) {
      next(error);
    }
  }

  // Update holiday
  async updateHoliday(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { name, date, year, type, isRecurring, description, applicableTo } = req.body;

      const existingHoliday = await prisma.holiday.findUnique({
        where: { id }
      });

      if (!existingHoliday) {
        throw new AppError('Holiday not found', 404);
      }

      const updateData: any = {
        updatedBy: req.user.id
      };

      if (name !== undefined) updateData.name = name;
      if (date !== undefined) {
        updateData.date = new Date(date);
        updateData.year = year || new Date(date).getFullYear();
      }
      if (type !== undefined) updateData.type = type;
      if (isRecurring !== undefined) updateData.isRecurring = isRecurring;
      if (description !== undefined) updateData.description = description;
      if (applicableTo !== undefined) updateData.applicableTo = applicableTo;

      const holiday = await prisma.holiday.update({
        where: { id },
        data: updateData
      });

      logger.info(`Holiday updated: ${id} by user ${req.user.id}`);
      await auditLog('HOLIDAY_UPDATED', 'Holiday', id, existingHoliday, updateData, req.ip);

      res.json({
        success: true,
        message: 'Holiday updated successfully',
        data: holiday
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete holiday
  async deleteHoliday(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const holiday = await prisma.holiday.findUnique({
        where: { id }
      });

      if (!holiday) {
        throw new AppError('Holiday not found', 404);
      }

      await prisma.holiday.delete({
        where: { id }
      });

      logger.info(`Holiday deleted: ${id} by user ${req.user.id}`);
      await auditLog('HOLIDAY_DELETED', 'Holiday', id, holiday, null, req.ip);

      res.json({
        success: true,
        message: 'Holiday deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get upcoming holidays
  async getUpcomingHolidays(req: Request, res: Response, next: NextFunction) {
    try {
      const { limit = 10 } = req.query;

      const holidays = await prisma.holiday.findMany({
        where: {
          date: {
            gte: new Date()
          }
        },
        take: Number(limit),
        orderBy: { date: 'asc' }
      });

      res.json({
        success: true,
        data: holidays
      });
    } catch (error) {
      next(error);
    }
  }
}

export const holidayController = new HolidayController();
