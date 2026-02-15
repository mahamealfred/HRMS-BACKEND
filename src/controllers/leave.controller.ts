// src/controllers/leave.controller.ts
import { Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';
import { addDays, isWeekend, isBefore, startOfDay } from 'date-fns';
import { notificationService } from '../services/notification.service';

export class LeaveController {
  // Create leave request
  async requestLeave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { leaveType, startDate, endDate, reason, isHalfDay, halfDayDate, halfDaySession } = req.body;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const start = new Date(startDate);
      const end = new Date(endDate);

      // Validate dates
      if (isBefore(end, start)) {
        throw new AppError('End date cannot be before start date', 400);
      }

      if (isBefore(start, startOfDay(new Date()))) {
        throw new AppError('Cannot apply for leave in the past', 400);
      }

      // Calculate total days excluding weekends
      let totalDays = 0;
      let currentDate = new Date(start);
      
      while (currentDate <= end) {
        if (!isWeekend(currentDate)) {
          totalDays++;
        }
        currentDate = addDays(currentDate, 1);
      }

      if (isHalfDay) {
        totalDays = 0.5;
      }

      // Check leave balance
      const leaveBalance = await prisma.leaveBalance.findFirst({
        where: {
          employeeId,
          leaveType,
          year: new Date().getFullYear()
        }
      });

      if (!leaveBalance || leaveBalance.availableDays < totalDays) {
        throw new AppError('Insufficient leave balance', 400);
      }

      // Check for overlapping leave requests
      const overlapping = await prisma.leaveRequest.findFirst({
        where: {
          employeeId,
          status: { in: ['PENDING', 'APPROVED'] },
          OR: [
            {
              startDate: { lte: end },
              endDate: { gte: start }
            }
          ]
        }
      });

      if (overlapping) {
        throw new AppError('Leave request overlaps with existing leave', 400);
      }

      // Create leave request
      const leaveRequest = await prisma.leaveRequest.create({
        data: {
          employeeId,
          leaveType,
          startDate: start,
          endDate: end,
          totalDays,
          reason,
          isHalfDay,
          halfDayDate: halfDayDate ? new Date(halfDayDate) : null,
          halfDaySession,
          status: 'PENDING',
          createdBy: req.user.id
        },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              },
              reportsTo: {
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
          }
        }
      });

      // Update pending days in leave balance
      await prisma.leaveBalance.update({
        where: { id: leaveBalance.id },
        data: {
          pendingDays: leaveBalance.pendingDays + totalDays,
          availableDays: leaveBalance.availableDays - totalDays
        }
      });

      // Notify manager
      if (leaveRequest.employee.reportsTo && leaveRequest.employee.reportsTo.user) {
        await notificationService.send({
          userId: leaveRequest.employee.reportsTo.userId,
          title: 'New Leave Request',
          message: `${leaveRequest.employee.user.firstName} ${leaveRequest.employee.user.lastName} has requested ${totalDays} days of ${leaveType} leave`,
          type: 'INFO',
          link: `/leave/requests/${leaveRequest.id}`
        });
      }

      logger.info(`Leave request created: ${leaveRequest.id}`);
      await auditLog('CREATE', 'LeaveRequest', leaveRequest.id, null, leaveRequest, req.ip, req.user.id);

      res.status(201).json({
        success: true,
        message: 'Leave request submitted successfully',
        data: leaveRequest
      });
    } catch (error) {
      next(error);
    }
  }

  // Get leave requests (with filters)
  async getLeaveRequests(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const {
        status,
        leaveType,
        employeeId,
        startDate,
        endDate,
        page = 1,
        limit = 10
      } = req.query;

      const where: any = {};

      if (status) where.status = status;
      if (leaveType) where.leaveType = leaveType;
      if (employeeId) where.employeeId = employeeId;
      
      if (startDate || endDate) {
        where.startDate = {};
        if (startDate) where.startDate.gte = new Date(startDate as string);
        if (endDate) where.startDate.lte = new Date(endDate as string);
      }

      // If user is not admin/manager, show only their requests
      if (req.user.role === 'EMPLOYEE') {
        where.employeeId = req.user.employee?.id;
      }

      // If manager, show team requests
      if (req.user.role === 'MANAGER' && !employeeId) {
        const team = await prisma.employee.findMany({
          where: { reportsToId: req.user.employee?.id },
          select: { id: true }
        });
        where.employeeId = { in: team.map(t => t.id) };
      }

      const skip = (Number(page) - 1) * Number(limit);

      const [requests, total] = await Promise.all([
        prisma.leaveRequest.findMany({
          where,
          include: {
            employee: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    avatar: true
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
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: Number(limit)
        }),
        prisma.leaveRequest.count({ where })
      ]);

      res.json({
        success: true,
        data: requests,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Approve leave request
  async approveLeave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];
      const { comments } = req.body;

      const leaveRequest = await prisma.leaveRequest.findUnique({
        where: { id },
        include: {
          employee: {
            include: {
              user: true
            }
          }
        }
      });

      if (!leaveRequest) {
        throw new AppError('Leave request not found', 404);
      }

      if (leaveRequest.status !== 'PENDING') {
        throw new AppError('Leave request is already processed', 400);
      }

      // Update leave request
      const updatedRequest = await prisma.leaveRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approverId: req.user.employee?.id,
          approvedAt: new Date(),
          comments: comments,
          updatedBy: req.user.id
        }
      });

      // Update leave balance (move from pending to used)
      const leaveBalance = await prisma.leaveBalance.findFirst({
        where: {
          employeeId: leaveRequest.employeeId,
          leaveType: leaveRequest.leaveType,
          year: leaveRequest.startDate.getFullYear()
        }
      });

      if (leaveBalance) {
        await prisma.leaveBalance.update({
          where: { id: leaveBalance.id },
          data: {
            pendingDays: leaveBalance.pendingDays - leaveRequest.totalDays,
            usedDays: leaveBalance.usedDays + leaveRequest.totalDays
          }
        });
      }

      // Notify employee
      await notificationService.send({
        userId: leaveRequest.employee.userId,
        title: 'Leave Request Approved',
        message: `Your ${leaveRequest.leaveType} leave request for ${leaveRequest.totalDays} days has been approved`,
        type: 'SUCCESS',
        link: `/leave/requests/${id}`
      });

      logger.info(`Leave request approved: ${id}`);
      await auditLog('APPROVE', 'LeaveRequest', id, leaveRequest, updatedRequest, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Leave request approved successfully',
        data: updatedRequest
      });
    } catch (error) {
      next(error);
    }
  }

  // Reject leave request
  async rejectLeave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];
      const { reason } = req.body;

      if (!reason) {
        throw new AppError('Rejection reason is required', 400);
      }

      const leaveRequest = await prisma.leaveRequest.findUnique({
        where: { id },
        include: {
          employee: {
            include: {
              user: true
            }
          }
        }
      });

      if (!leaveRequest) {
        throw new AppError('Leave request not found', 404);
      }

      if (leaveRequest.status !== 'PENDING') {
        throw new AppError('Leave request is already processed', 400);
      }

      // Update leave request
      const updatedRequest = await prisma.leaveRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          approverId: req.user.employee?.id,
          approvedAt: new Date(),
          rejectionReason: reason,
          updatedBy: req.user.id
        }
      });

      // Return days to available balance
      const leaveBalance = await prisma.leaveBalance.findFirst({
        where: {
          employeeId: leaveRequest.employeeId,
          leaveType: leaveRequest.leaveType,
          year: leaveRequest.startDate.getFullYear()
        }
      });

      if (leaveBalance) {
        await prisma.leaveBalance.update({
          where: { id: leaveBalance.id },
          data: {
            pendingDays: leaveBalance.pendingDays - leaveRequest.totalDays,
            availableDays: leaveBalance.availableDays + leaveRequest.totalDays
          }
        });
      }

      // Notify employee
      await notificationService.send({
        userId: leaveRequest.employee.userId,
        title: 'Leave Request Rejected',
        message: `Your ${leaveRequest.leaveType} leave request has been rejected`,
        type: 'ERROR',
        link: `/leave/requests/${id}`
      });

      logger.info(`Leave request rejected: ${id}`);
      await auditLog('REJECT', 'LeaveRequest', id, leaveRequest, updatedRequest, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Leave request rejected',
        data: updatedRequest
      });
    } catch (error) {
      next(error);
    }
  }

  // Cancel leave request
  async cancelLeave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];

      const leaveRequest = await prisma.leaveRequest.findUnique({
        where: { id },
        include: {
          employee: true
        }
      });

      if (!leaveRequest) {
        throw new AppError('Leave request not found', 404);
      }

      if (leaveRequest.employeeId !== req.user.employee?.id) {
        throw new AppError('You can only cancel your own leave requests', 403);
      }

      if (!['PENDING', 'APPROVED'].includes(leaveRequest.status)) {
        throw new AppError('Cannot cancel this leave request', 400);
      }

      // Update leave request
      const updatedRequest = await prisma.leaveRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          updatedBy: req.user.id
        }
      });

      // Update leave balance
      const leaveBalance = await prisma.leaveBalance.findFirst({
        where: {
          employeeId: leaveRequest.employeeId,
          leaveType: leaveRequest.leaveType,
          year: leaveRequest.startDate.getFullYear()
        }
      });

      if (leaveBalance) {
        if (leaveRequest.status === 'PENDING') {
          await prisma.leaveBalance.update({
            where: { id: leaveBalance.id },
            data: {
              pendingDays: leaveBalance.pendingDays - leaveRequest.totalDays,
              availableDays: leaveBalance.availableDays + leaveRequest.totalDays
            }
          });
        } else if (leaveRequest.status === 'APPROVED') {
          await prisma.leaveBalance.update({
            where: { id: leaveBalance.id },
            data: {
              usedDays: leaveBalance.usedDays - leaveRequest.totalDays,
              availableDays: leaveBalance.availableDays + leaveRequest.totalDays
            }
          });
        }
      }

      // Notify manager
      if (leaveRequest.status === 'APPROVED') {
        const employee = await prisma.employee.findUnique({
          where: { id: leaveRequest.employeeId },
          include: { reportsTo: { include: { user: true } } }
        });

        if (employee?.reportsTo) {
          await notificationService.send({
            userId: employee.reportsTo.user.id,
            title: 'Leave Request Cancelled',
            message: `An approved leave request has been cancelled`,
            type: 'WARNING',
            link: `/leave/requests/${id}`
          });
        }
      }

      logger.info(`Leave request cancelled: ${id}`);
      await auditLog('CANCEL', 'LeaveRequest', id, leaveRequest, updatedRequest, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Leave request cancelled successfully',
        data: updatedRequest
      });
    } catch (error) {
      next(error);
    }
  }

  // Get leave balances
  async getLeaveBalances(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const employeeId = req.user.employee?.id;
      const { year = new Date().getFullYear() } = req.query;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const balances = await prisma.leaveBalance.findMany({
        where: {
          employeeId,
          year: Number(year)
        },
        orderBy: { leaveType: 'asc' }
      });

      // If no balances exist, create default ones
      if (balances.length === 0) {
        const defaultBalances = [
          { leaveType: 'ANNUAL', totalDays: 20 },
          { leaveType: 'SICK', totalDays: 12 },
          { leaveType: 'MATERNITY', totalDays: 180 },
          { leaveType: 'PATERNITY', totalDays: 15 },
          { leaveType: 'UNPAID', totalDays: 10 }
        ];

        for (const bal of defaultBalances) {
          await prisma.leaveBalance.create({
            data: {
              employeeId,
              leaveType: bal.leaveType as any,
              year: Number(year),
              totalDays: bal.totalDays,
              availableDays: bal.totalDays,
              usedDays: 0,
              pendingDays: 0,
              carriedForward: 0
            }
          });
        }

        // Fetch newly created balances
        const newBalances = await prisma.leaveBalance.findMany({
          where: {
            employeeId,
            year: Number(year)
          }
        });

        res.json({
          success: true,
          data: newBalances
        });
        return;
      }

      res.json({
        success: true,
        data: balances
      });
    } catch (error) {
      next(error);
    }
  }

  // Update leave balance (HR only)
  async updateLeaveBalance(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = typeof req.params.employeeId === 'string' ? req.params.employeeId : req.params.employeeId[0];
      const { leaveType, year, totalDays, carriedForward } = req.body;

      const employee = await prisma.employee.findUnique({
        where: { id: employeeId }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      const existingBalance = await prisma.leaveBalance.findFirst({
        where: {
          employeeId: employeeId,
          leaveType,
          year
        }
      });

      let balance;
      if (existingBalance) {
        // Update existing balance
        const additionalDays = totalDays - existingBalance.totalDays;
        balance = await prisma.leaveBalance.update({
          where: { id: existingBalance.id },
          data: {
            totalDays,
            carriedForward: carriedForward || existingBalance.carriedForward,
            availableDays: existingBalance.availableDays + additionalDays,
            updatedBy: req.user.id
          }
        });
      } else {
        // Create new balance
        balance = await prisma.leaveBalance.create({
          data: {
            employeeId,
            leaveType,
            year,
            totalDays,
            carriedForward: carriedForward || 0,
            availableDays: totalDays + (carriedForward || 0),
            usedDays: 0,
            pendingDays: 0,
            createdBy: req.user.id
          }
        });
      }

      logger.info(`Leave balance updated for employee: ${employeeId}`);
      await auditLog('UPDATE', 'LeaveBalance', balance.id, existingBalance, balance, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Leave balance updated successfully',
        data: balance
      });
    } catch (error) {
      next(error);
    }
  }

  // Get leave statistics
  async getLeaveStatistics(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { year = new Date().getFullYear(), departmentId } = req.query;

      const where: any = {
        startDate: {
          gte: new Date(Number(year), 0, 1),
          lte: new Date(Number(year), 11, 31)
        }
      };

      if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

      const [byType, byMonth, byStatus, topRequesters] = await Promise.all([
        // Group by leave type
        prisma.leaveRequest.groupBy({
          by: ['leaveType'],
          where: { status: 'APPROVED', ...where },
          _sum: { totalDays: true },
          _count: true
        }),
        // Group by month
        prisma.$queryRaw`
          SELECT 
            EXTRACT(MONTH FROM "startDate") as month,
            COUNT(*) as count,
            SUM("totalDays") as total_days
          FROM "LeaveRequest"
          WHERE 
            "status" = 'APPROVED'
            AND EXTRACT(YEAR FROM "startDate") = ${Number(year)}
          GROUP BY EXTRACT(MONTH FROM "startDate")
          ORDER BY month
        `,
        // Group by status
        prisma.leaveRequest.groupBy({
          by: ['status'],
          where,
          _count: true
        }),
        // Top requesters
        prisma.leaveRequest.groupBy({
          by: ['employeeId'],
          where: { status: 'APPROVED', ...where },
          _sum: { totalDays: true },
          _count: true,
          orderBy: {
            _sum: {
              totalDays: 'desc'
            }
          },
          take: 5
        })
      ]);

      // Get employee details for top requesters
      const topEmployees = await Promise.all(
        topRequesters.map(async (r) => {
          const employee = await prisma.employee.findUnique({
            where: { id: r.employeeId },
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              }
            }
          });
          return {
            employee: employee ? `${employee.user.firstName} ${employee.user.lastName}` : 'Unknown',
            totalDays: r._sum.totalDays,
            requests: r._count
          };
        })
      );

      res.json({
        success: true,
        data: {
          year: Number(year),
          byLeaveType: byType.map(t => ({
            type: t.leaveType,
            totalDays: t._sum.totalDays || 0,
            count: t._count
          })),
          byMonth,
          byStatus,
          topRequesters: topEmployees
        }
      });
    } catch (error) {
      next(error);
    }
  }
}