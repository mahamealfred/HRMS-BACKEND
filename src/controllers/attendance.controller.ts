// src/controllers/attendance.controller.ts
import { Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { notificationService } from '../services/notification.service';
import { AuthRequest } from '../middleware/auth.middleware';
import { startOfDay, endOfDay, differenceInMinutes } from 'date-fns';

export class AttendanceController {
  // Clock In
  async clockIn(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { location, device, notes } = req.body;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const today = new Date();
      const start = startOfDay(today);
      const end = endOfDay(today);

      // Check if already clocked in today
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end
          }
        }
      });

      if (existingAttendance) {
        throw new AppError('Already clocked in today', 400);
      }

      // Get employee's shift to determine expected check-in time
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { shift: true }
      });

      // Calculate late minutes if applicable
      let lateMinutes = 0;
      if (employee?.shift) {
        const [hours, minutes] = employee.shift.startTime.split(':').map(Number);
        const shiftStartTime = new Date(today);
        shiftStartTime.setHours(hours, minutes, 0);
        
        if (today > shiftStartTime) {
          lateMinutes = differenceInMinutes(today, shiftStartTime);
          
          // Subtract grace time if applicable
          if (employee.shift.graceTime) {
            lateMinutes = Math.max(0, lateMinutes - employee.shift.graceTime);
          }
        }
      }

      // Create attendance record
      const attendance = await prisma.attendance.create({
        data: {
          employeeId,
          date: today,
          clockIn: today,
          clockInLocation: location,
          clockInIP: req.ip,
          clockInDevice: device,
          status: lateMinutes > 15 ? 'LATE' : 'PRESENT',
          lateMinutes: lateMinutes > 0 ? lateMinutes : 0,
          notes,
          createdBy: req.user.id
        }
      });

      logger.info(`Employee clocked in: ${employeeId}`);
      await auditLog('CLOCK_IN', 'Attendance', attendance.id, null, attendance, req.ip, req.user.id);

      // Send notification to manager if late
      if (lateMinutes > 30 && employee?.reportsToId) {
        const manager = await prisma.employee.findFirst({
          where: { id: employee.reportsToId },
          include: { user: true }
        });

        if (manager) {
          await notificationService.send({
            userId: manager.user.id,
            title: 'Employee Late Check-in',
            message: `${req.user.firstName} ${req.user.lastName} checked in ${lateMinutes} minutes late`,
            type: 'WARNING',
            link: `/attendance/${attendance.id}`
          });
        }
      }

      res.json({
        success: true,
        message: lateMinutes > 15 ? 'Clocked in (Late)' : 'Clocked in successfully',
        data: attendance
      });
    } catch (error) {
      next(error);
    }
  }

  // Clock Out
  async clockOut(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { location, device, notes } = req.body;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const today = new Date();
      const start = startOfDay(today);
      const end = endOfDay(today);

      // Find today's attendance
      const attendance = await prisma.attendance.findFirst({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end
          },
          clockOut: null
        }
      });

      if (!attendance) {
        throw new AppError('No active clock-in found for today', 400);
      }

      // Get employee's shift to calculate overtime
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { shift: true }
      });

      // Calculate working hours and overtime
      let workingHours = 0;
      let overtime = 0;

      if (employee?.shift && attendance.clockIn) {
        const clockInTime = attendance.clockIn;
        const workingMinutes = differenceInMinutes(today, clockInTime);
        workingHours = Number((workingMinutes / 60).toFixed(2));

        // Calculate overtime based on shift hours
        const shiftHours = employee.shift.workingHours;
        if (workingHours > shiftHours) {
          overtime = Number((workingHours - shiftHours).toFixed(2));
        }
      }

      // Update attendance
      const updatedAttendance = await prisma.attendance.update({
        where: { id: attendance.id },
        data: {
          clockOut: today,
          clockOutLocation: location,
          clockOutIP: req.ip,
          clockOutDevice: device,
          workingHours,
          overtime,
          notes: notes ? `${attendance.notes || ''} ${notes}`.trim() : attendance.notes,
          updatedBy: req.user.id
        }
      });

      logger.info(`Employee clocked out: ${employeeId}`);
      await auditLog('CLOCK_OUT', 'Attendance', attendance.id, attendance, updatedAttendance, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Clocked out successfully',
        data: {
          ...updatedAttendance,
          workingHours,
          overtime
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get today's attendance status
  async getTodayStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const today = new Date();
      const start = startOfDay(today);
      const end = endOfDay(today);

      const attendance = await prisma.attendance.findFirst({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end
          }
        }
      });

      // Get shift details
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { shift: true }
      });

      // Get holiday if today is a holiday
      const holiday = await prisma.holiday.findFirst({
        where: {
          date: {
            gte: start,
            lte: end
          }
        }
      });

      res.json({
        success: true,
        data: {
          date: today,
          status: attendance ? 'CLOCKED_IN' : 'NOT_CLOCKED',
          attendance,
          shift: employee?.shift,
          isHoliday: !!holiday,
          holiday
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get attendance history
  async getAttendanceHistory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { startDate, endDate, page = 1, limit = 30 } = req.query;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const start = startDate ? new Date(startDate as string) : startOfDay(new Date());
      const end = endDate ? new Date(endDate as string) : endOfDay(new Date());

      const skip = (Number(page) - 1) * Number(limit);

      const [attendance, total, summary] = await Promise.all([
        prisma.attendance.findMany({
          where: {
            employeeId,
            date: {
              gte: start,
              lte: end
            }
          },
          orderBy: { date: 'desc' },
          skip,
          take: Number(limit)
        }),
        prisma.attendance.count({
          where: {
            employeeId,
            date: {
              gte: start,
              lte: end
            }
          }
        }),
        prisma.attendance.aggregate({
          where: {
            employeeId,
            date: {
              gte: start,
              lte: end
            }
          },
          _sum: {
            workingHours: true,
            overtime: true,
            lateMinutes: true
          },
          _avg: {
            workingHours: true
          }
        })
      ]);

      res.json({
        success: true,
        data: attendance,
        summary: {
          totalDays: attendance.length,
          totalWorkingHours: summary._sum.workingHours || 0,
          totalOvertime: summary._sum.overtime || 0,
          averageWorkingHours: summary._avg.workingHours || 0,
          totalLateMinutes: summary._sum.lateMinutes || 0
        },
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

  // Get team attendance (for managers)
  async getTeamAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const managerId = req.user.employee?.id;
      const { date } = req.query;

      if (!managerId) {
        throw new AppError('Employee record not found', 404);
      }

      const targetDate = date ? new Date(date as string) : new Date();
      const start = startOfDay(targetDate);
      const end = endOfDay(targetDate);

      // Get all subordinates
      const subordinates = await prisma.employee.findMany({
        where: { reportsToId: managerId },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              avatar: true
            }
          },
          shift: true
        }
      });

      // Get their attendance for the day
      const attendance = await prisma.attendance.findMany({
        where: {
          employeeId: {
            in: subordinates.map(s => s.id)
          },
          date: {
            gte: start,
            lte: end
          }
        }
      });

      // Combine data
      const teamAttendance = subordinates.map(sub => {
        const att = attendance.find(a => a.employeeId === sub.id);
        return {
          employeeId: sub.id,
          employeeName: `${sub.user.firstName} ${sub.user.lastName}`,
          avatar: sub.user.avatar,
          shift: sub.shift,
          attendance: att || null,
          status: att ? 'PRESENT' : 'ABSENT'
        };
      });

      // Get summary
      const summary = {
        total: subordinates.length,
        present: attendance.filter(a => a.clockIn).length,
        absent: subordinates.length - attendance.filter(a => a.clockIn).length,
        late: attendance.filter(a => a.lateMinutes && a.lateMinutes > 0).length
      };

      res.json({
        success: true,
        data: {
          date: targetDate,
          summary,
          team: teamAttendance
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Manual attendance entry (HR/Manager only)
  async markAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { employeeId, date, clockIn, clockOut, status, reason } = req.body;

      // Check if employee exists
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      const attendanceDate = new Date(date);
      const start = startOfDay(attendanceDate);
      const end = endOfDay(attendanceDate);

      // Check if attendance already exists for this date
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end
          }
        }
      });

      let attendance;
      let action;

      if (existingAttendance) {
        // Update existing attendance
        attendance = await prisma.attendance.update({
          where: { id: existingAttendance.id },
          data: {
            clockIn: clockIn ? new Date(clockIn) : existingAttendance.clockIn,
            clockOut: clockOut ? new Date(clockOut) : existingAttendance.clockOut,
            status,
            notes: reason,
            updatedBy: req.user.id
          }
        });
        action = 'UPDATED';
      } else {
        // Create new attendance
        attendance = await prisma.attendance.create({
          data: {
            employeeId,
            date: attendanceDate,
            clockIn: clockIn ? new Date(clockIn) : null,
            clockOut: clockOut ? new Date(clockOut) : null,
            status,
            notes: reason,
            createdBy: req.user.id
          }
        });
        action = 'CREATED';
      }

      logger.info(`Attendance manually ${action} for employee: ${employeeId}`);
      await auditLog('MANUAL_ATTENDANCE', 'Attendance', attendance.id, existingAttendance, attendance, req.ip, req.user.id);

      res.json({
        success: true,
        message: `Attendance ${action.toLowerCase()} successfully`,
        data: attendance
      });
    } catch (error) {
      next(error);
    }
  }

  // Get attendance report
  async getAttendanceReport(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, departmentId, employeeId } = req.query;

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      // Build where clause
      const where: any = {
        date: {
          gte: start,
          lte: end
        }
      };

      if (employeeId) {
        where.employeeId = employeeId;
      } else if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

      // Get attendance records
      const attendance = await prisma.attendance.findMany({
        where,
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              },
              department: true
            }
          }
        },
        orderBy: [
          { employeeId: 'asc' },
          { date: 'asc' }
        ]
      });

      // Group by employee
      const report: any[] = [];
      const employeeMap = new Map();

      attendance.forEach(record => {
        const empId = record.employeeId;
        if (!employeeMap.has(empId)) {
          employeeMap.set(empId, {
            employeeId: empId,
            employeeName: `${record.employee.user.firstName} ${record.employee.user.lastName}`,
            department: record.employee.department?.name,
            records: []
          });
        }
        
        const empData = employeeMap.get(empId);
        empData.records.push({
          date: record.date,
          clockIn: record.clockIn,
          clockOut: record.clockOut,
          status: record.status,
          workingHours: record.workingHours,
          overtime: record.overtime,
          lateMinutes: record.lateMinutes
        });
      });

      // Calculate summaries
      for (const [_, data] of employeeMap) {
        const totalDays = data.records.length;
        const presentDays = data.records.filter((r: any) => r.status !== 'ABSENT').length;
        const totalWorkingHours = data.records.reduce((sum: number, r: any) => sum + (r.workingHours || 0), 0);
        const totalOvertime = data.records.reduce((sum: number, r: any) => sum + (r.overtime || 0), 0);
        const totalLateMinutes = data.records.reduce((sum: number, r: any) => sum + (r.lateMinutes || 0), 0);

        report.push({
          ...data,
          summary: {
            totalDays,
            presentDays,
            absentDays: totalDays - presentDays,
            totalWorkingHours,
            averageWorkingHours: totalWorkingHours / totalDays,
            totalOvertime,
            totalLateMinutes,
            averageLateMinutes: totalLateMinutes / totalDays
          }
        });
      }

      res.json({
        success: true,
        data: {
          period: {
            start,
            end
          },
          report
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const attendanceController = new AttendanceController();