// src/controllers/dashboard.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';

export class DashboardController {
  // Get dashboard overview (all roles)
  async getDashboardOverview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;

      // Common stats
      const [totalEmployees, totalDepartments, activeLeaves, upcomingHolidays] = await Promise.all([
        prisma.employee.count({ where: { deletedAt: null } }),
        prisma.department.count({ where: { deletedAt: null, isActive: true } }),
        prisma.leaveRequest.count({
          where: {
            status: 'APPROVED',
            startDate: { lte: new Date() },
            endDate: { gte: new Date() }
          }
        }),
        prisma.holiday.findMany({
          where: {
            date: { gte: new Date() }
          },
          take: 5,
          orderBy: { date: 'asc' }
        })
      ]);

      let employeeSpecificData = null;

      if (employeeId) {
        // Get employee-specific data
        const [todayAttendance, leaveBalance, recentLeaves] = await Promise.all([
          prisma.attendance.findFirst({
            where: {
              employeeId,
              date: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
                lt: new Date(new Date().setHours(23, 59, 59, 999))
              }
            }
          }),
          prisma.leaveBalance.findMany({
            where: {
              employeeId,
              year: new Date().getFullYear()
            }
          }),
          prisma.leaveRequest.findMany({
            where: { employeeId },
            take: 5,
            orderBy: { createdAt: 'desc' }
          })
        ]);

        employeeSpecificData = {
          todayAttendance,
          leaveBalance,
          recentLeaves
        };
      }

      res.json({
        success: true,
        data: {
          overview: {
            totalEmployees,
            totalDepartments,
            activeLeaves,
            upcomingHolidays: upcomingHolidays.length
          },
          upcomingHolidays,
          employeeData: employeeSpecificData
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get HR dashboard
  async getHRDashboard(_req: Request, res: Response, next: NextFunction) {
    try {
      const currentYear = new Date().getFullYear();
      const currentMonth = new Date().getMonth() + 1;

      const [
        totalEmployees,
        activeEmployees,
        pendingLeaves,
        todayAttendance,
        monthlyPayroll,
        newHiresThisMonth,
        departmentStats
      ] = await Promise.all([
        prisma.employee.count({ where: { deletedAt: null } }),
        prisma.employee.count({ where: { deletedAt: null, employmentType: 'PERMANENT' } }),
        prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
        prisma.attendance.count({
          where: {
            date: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
              lt: new Date(new Date().setHours(23, 59, 59, 999))
            },
            status: 'PRESENT'
          }
        }),
        prisma.payroll.count({
          where: {
            year: currentYear,
            month: currentMonth
          }
        }),
        prisma.employee.count({
          where: {
            hireDate: {
              gte: new Date(currentYear, currentMonth - 1, 1),
              lt: new Date(currentYear, currentMonth, 1)
            },
            deletedAt: null
          }
        }),
        prisma.department.findMany({
          where: { deletedAt: null },
          include: {
            _count: {
              select: { employees: true }
            }
          },
          take: 10,
          orderBy: {
            employees: {
              _count: 'desc'
            }
          }
        })
      ]);

      res.json({
        success: true,
        data: {
          employees: {
            total: totalEmployees,
            active: activeEmployees,
            newHires: newHiresThisMonth
          },
          todayStats: {
            attendance: todayAttendance,
            pendingLeaves
          },
          payroll: {
            monthlyRecords: monthlyPayroll
          },
          departments: departmentStats.map(d => ({
            name: d.name,
            employeeCount: d._count.employees
          }))
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get manager dashboard
  async getManagerDashboard(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;

      if (!employeeId) {
        throw new Error('Employee record not found');
      }

      // Get team members
      const teamMembers = await prisma.employee.findMany({
        where: {
          reportsToId: employeeId,
          deletedAt: null
        },
        select: {
          id: true,
          employeeId: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true
            }
          },
          position: true,
          department: true
        }
      });

      const teamMemberIds = teamMembers.map(t => t.id);

      const [pendingLeaves, todayAttendance, teamPerformance] = await Promise.all([
        prisma.leaveRequest.findMany({
          where: {
            employeeId: { in: teamMemberIds },
            status: 'PENDING'
          },
          include: {
            employee: {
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
          take: 10
        }),
        prisma.attendance.count({
          where: {
            employeeId: { in: teamMemberIds },
            date: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
              lt: new Date(new Date().setHours(23, 59, 59, 999))
            },
            status: 'PRESENT'
          }
        }),
        prisma.performanceReview.findMany({
          where: {
            reviewerId: employeeId,
            status: { not: 'COMPLETED' }
          },
          take: 5,
          include: {
            employee: {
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
        })
      ]);

      res.json({
        success: true,
        data: {
          teamSize: teamMembers.length,
          teamMembers,
          pendingLeaves: pendingLeaves.length,
          pendingLeaveRequests: pendingLeaves,
          todayAttendance,
          pendingReviews: teamPerformance
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get employee dashboard
  async getEmployeeDashboard(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;

      if (!employeeId) {
        throw new Error('Employee record not found');
      }

      const currentYear = new Date().getFullYear();

      const [
        todayAttendance,
        leaveBalance,
        recentLeaves,
        recentPayslips,
        upcomingReviews
      ] = await Promise.all([
        prisma.attendance.findFirst({
          where: {
            employeeId,
            date: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
              lt: new Date(new Date().setHours(23, 59, 59, 999))
            }
          }
        }),
        prisma.leaveBalance.findMany({
          where: {
            employeeId,
            year: currentYear
          }
        }),
        prisma.leaveRequest.findMany({
          where: { employeeId },
          take: 5,
          orderBy: { createdAt: 'desc' }
        }),
        prisma.payroll.findMany({
          where: { employeeId },
          take: 3,
          orderBy: { year: 'desc', month: 'desc' }
        }),
        prisma.performanceReview.findMany({
          where: {
            employeeId,
            status: { not: 'COMPLETED' }
          },
          include: {
            reviewer: {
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
        })
      ]);

      res.json({
        success: true,
        data: {
          attendance: {
            today: todayAttendance
          },
          leaves: {
            balance: leaveBalance,
            recent: recentLeaves
          },
          payroll: {
            recent: recentPayslips
          },
          performance: {
            upcomingReviews
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const dashboardController = new DashboardController();
