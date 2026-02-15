// src/controllers/timesheet.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class TimesheetController {
  // Create/Submit timesheet
  async submitTimesheet(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { weekStartDate, weekEndDate, entries, totalHours, overtimeHours, comments } = req.body;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      // Check if timesheet already exists for this week
      const existing = await prisma.timesheet.findFirst({
        where: {
          employeeId,
          weekStartDate: new Date(weekStartDate)
        }
      });

      if (existing) {
        throw new AppError('Timesheet already exists for this week', 400);
      }

      const timesheet = await prisma.timesheet.create({
        data: {
          employeeId,
          weekStartDate: new Date(weekStartDate),
          weekEndDate: new Date(weekEndDate),
          entries,
          totalHours,
          overtimeHours: overtimeHours || 0,
          status: 'SUBMITTED',
          comments,
          createdBy: req.user.id
        },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          }
        }
      });

      logger.info(`Timesheet submitted by employee ${employeeId}`);
      await auditLog('TIMESHEET_SUBMITTED', 'Timesheet', timesheet.id, null, { weekStartDate }, req.ip);

      res.status(201).json({
        success: true,
        message: 'Timesheet submitted successfully',
        data: timesheet
      });
    } catch (error) {
      next(error);
    }
  }

  // Get my timesheets
  async getMyTimesheets(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { page = 1, limit = 10, status } = req.query;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = { employeeId };

      if (status) {
        where.status = status;
      }

      const [timesheets, total] = await Promise.all([
        prisma.timesheet.findMany({
          where,
          skip,
          take: Number(limit),
          orderBy: { weekStartDate: 'desc' }
        }),
        prisma.timesheet.count({ where })
      ]);

      res.json({
        success: true,
        data: timesheets,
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

  // Get all timesheets (Manager/HR)
  async getAllTimesheets(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        page = 1,
        limit = 10,
        employeeId,
        status,
        weekStartDate
      } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = {};

      if (employeeId) {
        where.employeeId = employeeId;
      }

      if (status) {
        where.status = status;
      }

      if (weekStartDate) {
        where.weekStartDate = new Date(weekStartDate as string);
      }

      const [timesheets, total] = await Promise.all([
        prisma.timesheet.findMany({
          where,
          skip,
          take: Number(limit),
          include: {
            employee: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    email: true
                  }
                },
                department: true
              }
            }
          },
          orderBy: { weekStartDate: 'desc' }
        }),
        prisma.timesheet.count({ where })
      ]);

      res.json({
        success: true,
        data: timesheets,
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

  // Get timesheet by ID
  async getTimesheetById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const timesheet = await prisma.timesheet.findUnique({
        where: { id },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              },
              department: true,
              position: true
            }
          },
          approver: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              }
            }
          }
        }
      });

      if (!timesheet) {
        throw new AppError('Timesheet not found', 404);
      }

      res.json({
        success: true,
        data: timesheet
      });
    } catch (error) {
      next(error);
    }
  }

  // Update timesheet (Draft only)
  async updateTimesheet(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { entries, totalHours, overtimeHours, comments } = req.body;

      const timesheet = await prisma.timesheet.findUnique({
        where: { id }
      });

      if (!timesheet) {
        throw new AppError('Timesheet not found', 404);
      }

      if (timesheet.status !== 'DRAFT') {
        throw new AppError('Can only update draft timesheets', 400);
      }

      const updated = await prisma.timesheet.update({
        where: { id },
        data: {
          entries,
          totalHours,
          overtimeHours,
          comments,
          updatedBy: req.user.id
        }
      });

      logger.info(`Timesheet updated: ${id} by user ${req.user.id}`);
      await auditLog('TIMESHEET_UPDATED', 'Timesheet', id, timesheet, { entries }, req.ip);

      res.json({
        success: true,
        message: 'Timesheet updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Approve timesheet (Manager)
  async approveTimesheet(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { comments } = req.body;
      const approverId = req.user.employee?.id;

      if (!approverId) {
        throw new AppError('Employee record not found', 404);
      }

      const timesheet = await prisma.timesheet.findUnique({
        where: { id }
      });

      if (!timesheet) {
        throw new AppError('Timesheet not found', 404);
      }

      if (timesheet.status !== 'SUBMITTED') {
        throw new AppError('Only submitted timesheets can be approved', 400);
      }

      const approved = await prisma.timesheet.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approverId,
          approvedAt: new Date(),
          comments,
          updatedBy: req.user.id
        },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          }
        }
      });

      logger.info(`Timesheet approved: ${id} by manager ${approverId}`);
      await auditLog('TIMESHEET_APPROVED', 'Timesheet', id, timesheet, { approverId }, req.ip);

      res.json({
        success: true,
        message: 'Timesheet approved successfully',
        data: approved
      });
    } catch (error) {
      next(error);
    }
  }

  // Reject timesheet (Manager)
  async rejectTimesheet(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { comments } = req.body;
      const approverId = req.user.employee?.id;

      if (!approverId) {
        throw new AppError('Employee record not found', 404);
      }

      if (!comments) {
        throw new AppError('Rejection reason is required', 400);
      }

      const timesheet = await prisma.timesheet.findUnique({
        where: { id }
      });

      if (!timesheet) {
        throw new AppError('Timesheet not found', 404);
      }

      if (timesheet.status !== 'SUBMITTED') {
        throw new AppError('Only submitted timesheets can be rejected', 400);
      }

      const rejected = await prisma.timesheet.update({
        where: { id },
        data: {
          status: 'REJECTED',
          approverId,
          approvedAt: new Date(),
          comments,
          updatedBy: req.user.id
        },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          }
        }
      });

      logger.info(`Timesheet rejected: ${id} by manager ${approverId}`);
      await auditLog('TIMESHEET_REJECTED', 'Timesheet', id, timesheet, { approverId, comments }, req.ip);

      res.json({
        success: true,
        message: 'Timesheet rejected successfully',
        data: rejected
      });
    } catch (error) {
      next(error);
    }
  }
}

export const timesheetController = new TimesheetController();
