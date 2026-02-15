// src/controllers/report.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
// TODO: Implement ReportGenerator service
// import { ReportGenerator } from '../services/report-generator.service';
import { startOfMonth, endOfMonth, startOfDay, endOfDay } from 'date-fns';

export class ReportController {
  // Generate employee report
  async employeeReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { format: outputFormat = 'json', departmentId, status } = req.query;

      const where: any = {};

      if (departmentId) where.departmentId = departmentId;
      if (status) where.user = { isActive: status === 'active' };

      const employees = await prisma.employee.findMany({
        where,
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              isActive: true,
              createdAt: true
            }
          },
          department: true,
          position: true,
          reportsTo: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              }
            }
          },
          _count: {
            select: {
              attendance: true,
              leaveRequests: true
            }
          }
        }
      });

      if (outputFormat === 'excel') {
        // TODO: Implement ReportGenerator service
        throw new Error('Report generation service not yet implemented');
        /* const generator = new ReportGenerator();
        const excelBuffer = await generator.generateEmployeeReport(employees);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=employee-report-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
        res.send(excelBuffer);
        return; */
      }

      if (outputFormat === 'pdf') {
        // TODO: Implement ReportGenerator service
        throw new Error('Report generation service not yet implemented');
        /* const generator = new ReportGenerator();
        const pdfBuffer = await generator.generateEmployeePDF(employees);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=employee-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
        res.send(pdfBuffer);
        return; */
      }

      res.json({
        success: true,
        data: employees
      });
    } catch (error) {
      next(error);
    }
  }

  // Generate attendance report
  async attendanceReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { 
        startDate, 
        endDate, 
        departmentId, 
        employeeId,
        format: outputFormat = 'json' 
      } = req.query;

      const start = startDate ? new Date(startDate as string) : startOfMonth(new Date());
      const end = endDate ? new Date(endDate as string) : endOfMonth(new Date());

      const where: any = {
        date: {
          gte: start,
          lte: end
        }
      };

      if (employeeId) {
        where.employeeId = employeeId as string;
      } else if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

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
          { date: 'asc' },
          { employeeId: 'asc' }
        ]
      });

      // Calculate summary
      const summary = {
        totalRecords: attendance.length,
        present: attendance.filter(a => a.status === 'PRESENT').length,
        absent: attendance.filter(a => a.status === 'ABSENT').length,
        late: attendance.filter(a => a.status === 'LATE').length,
        halfDay: attendance.filter(a => a.status === 'HALF_DAY').length,
        totalWorkingHours: attendance.reduce((sum, a) => sum + (a.workingHours || 0), 0),
        totalOvertime: attendance.reduce((sum, a) => sum + (a.overtime || 0), 0)
      };

      if (outputFormat === 'excel') {
        // TODO: Implement ReportGenerator service
        throw new Error('Report generation service not yet implemented');
        /* const generator = new ReportGenerator();
        const excelBuffer = await generator.generateAttendanceReport(attendance, summary);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=attendance-report-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
        res.send(excelBuffer);
        return; */
      }

      res.json({
        success: true,
        data: {
          period: { start, end },
          summary,
          records: attendance
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Generate leave report
  async leaveReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { 
        year = new Date().getFullYear(),
        departmentId,
        format: outputFormat = 'json' 
      } = req.query;

      const startDate = new Date(Number(year), 0, 1);
      const endDate = new Date(Number(year), 11, 31);

      const where: any = {
        startDate: {
          gte: startDate,
          lte: endDate
        }
      };

      if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

      const leaveRequests = await prisma.leaveRequest.findMany({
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
        orderBy: [
          { startDate: 'desc' },
          { createdAt: 'desc' }
        ]
      });

      // Calculate statistics
      const stats = {
        totalRequests: leaveRequests.length,
        approved: leaveRequests.filter(l => l.status === 'APPROVED').length,
        pending: leaveRequests.filter(l => l.status === 'PENDING').length,
        rejected: leaveRequests.filter(l => l.status === 'REJECTED').length,
        cancelled: leaveRequests.filter(l => l.status === 'CANCELLED').length,
        totalDays: leaveRequests.reduce((sum, l) => sum + l.totalDays, 0),
        byType: await prisma.leaveRequest.groupBy({
          by: ['leaveType'],
          where,
          _sum: { totalDays: true },
          _count: true
        })
      };

      if (outputFormat === 'excel') {
        // TODO: Implement ReportGenerator service
        throw new Error('Report generation service not yet implemented');
        /* const generator = new ReportGenerator();
        const excelBuffer = await generator.generateLeaveReport(leaveRequests, stats);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=leave-report-${year}.xlsx`);
        res.send(excelBuffer);
        return; */
      }

      res.json({
        success: true,
        data: {
          year,
          statistics: stats,
          requests: leaveRequests
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Generate payroll report
  async payrollReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { 
        month, 
        year,
        departmentId,
        format: outputFormat = 'json' 
      } = req.query;

      const where: any = {};

      if (month) where.month = Number(month);
      if (year) where.year = Number(year);

      if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

      const payrolls = await prisma.payroll.findMany({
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
              department: true,
              position: true
            }
          }
        },
        orderBy: [
          { year: 'desc' },
          { month: 'desc' }
        ]
      });

      // Calculate summaries
      const summary = {
        totalEmployees: payrolls.length,
        totalGross: payrolls.reduce((sum, p) => sum + p.grossEarnings, 0),
        totalNet: payrolls.reduce((sum, p) => sum + p.netSalary, 0),
        totalDeductions: payrolls.reduce((sum, p) => sum + p.totalDeductions, 0),
        totalPF: payrolls.reduce((sum, p) => sum + p.pf, 0),
        totalTDS: payrolls.reduce((sum, p) => sum + p.tds, 0),
        averageNet: payrolls.reduce((sum, p) => sum + p.netSalary, 0) / payrolls.length || 0,
        byDepartment: await prisma.$queryRaw`
          SELECT 
            d.name as department,
            COUNT(*) as count,
            SUM(p."netSalary") as total_salary,
            AVG(p."netSalary") as avg_salary
          FROM "Payroll" p
          JOIN "Employee" e ON p."employeeId" = e.id
          JOIN "Department" d ON e."departmentId" = d.id
          WHERE p.id IN (${payrolls.map(p => p.id)})
          GROUP BY d.id, d.name
        `
      };

      if (outputFormat === 'excel') {
        // TODO: Implement ReportGenerator service
        throw new Error('Report generation service not yet implemented');
        /* const generator = new ReportGenerator();
        const excelBuffer = await generator.generatePayrollReport(payrolls, summary);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=payroll-report-${month || 'all'}-${year}.xlsx`);
        res.send(excelBuffer);
        return; */
      }

      res.json({
        success: true,
        data: {
          period: month ? { month, year } : { year },
          summary,
          records: payrolls
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Generate dashboard data
  async getDashboardData(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const today = new Date();
      const todayStart = startOfDay(today);
      const todayEnd = endOfDay(today);
      const monthStart = startOfMonth(today);
      const monthEnd = endOfMonth(today);

      // Get counts and summaries
      const [
        totalEmployees,
        activeEmployees,
        todayAttendance,
        pendingLeaveRequests,
        upcomingHolidays,
        recentActivities,
        departmentStats,
        attendanceSummary,
        leaveSummary
      ] = await Promise.all([
        // Total employees
        prisma.employee.count(),
        
        // Active employees
        prisma.employee.count({
          where: { user: { isActive: true } }
        }),
        
        // Today's attendance
        prisma.attendance.findMany({
          where: {
            date: {
              gte: todayStart,
              lte: todayEnd
            }
          },
          include: {
            employee: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    avatar: true
                  }
                }
              }
            }
          }
        }),
        
        // Pending leave requests
        prisma.leaveRequest.count({
          where: { status: 'PENDING' }
        }),
        
        // Upcoming holidays
        prisma.holiday.findMany({
          where: {
            date: {
              gte: today
            }
          },
          orderBy: { date: 'asc' },
          take: 5
        }),
        
        // Recent activities
        prisma.auditLog.findMany({
          where: {
            timestamp: {
              gte: new Date(new Date().setDate(today.getDate() - 7))
            }
          },
          orderBy: { timestamp: 'desc' },
          take: 10
        }),
        
        // Department statistics
        prisma.department.findMany({
          include: {
            _count: {
              select: { employees: true }
            }
          }
        }),
        
        // Monthly attendance summary
        prisma.attendance.groupBy({
          by: ['status'],
          where: {
            date: {
              gte: monthStart,
              lte: monthEnd
            }
          },
          _count: true
        }),
        
        // Monthly leave summary
        prisma.leaveRequest.groupBy({
          by: ['status'],
          where: {
            createdAt: {
              gte: monthStart,
              lte: monthEnd
            }
          },
          _count: true
        })
      ]);

      // Calculate attendance metrics
      const presentCount = todayAttendance.filter(a => a.clockIn).length;
      const absentCount = totalEmployees - presentCount;

      res.json({
        success: true,
        data: {
          overview: {
            totalEmployees,
            activeEmployees,
            presentToday: presentCount,
            absentToday: absentCount,
            attendanceRate: totalEmployees ? (presentCount / totalEmployees) * 100 : 0,
            pendingLeaves: pendingLeaveRequests
          },
          attendance: {
            today: todayAttendance,
            monthly: attendanceSummary
          },
          leave: {
            pending: pendingLeaveRequests,
            monthly: leaveSummary
          },
          departments: departmentStats,
          holidays: upcomingHolidays,
          activities: recentActivities
        }
      });
    } catch (error) {
      next(error);
    }
  }
}