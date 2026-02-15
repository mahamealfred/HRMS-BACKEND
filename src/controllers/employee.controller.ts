// src/controllers/employee.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { emailService } from '../services/email.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class EmployeeController {
  // Create new employee
  async createEmployee(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const {
        email,
        firstName,
        lastName,
        phone,
        employeeId,
        departmentId,
        positionId,
        reportsToId,
        dateOfBirth,
        gender,
        maritalStatus,
        nationality,
        address,
        city,
        state,
        country,
        postalCode,
        employmentType,
        hireDate,
        probationEndDate,
        salary,
        bankName,
        bankAccountNumber,
        bankIFSCCode,
        shiftId
      } = req.body;

      // Check if email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email }
      });

      if (existingUser) {
        throw new AppError('Email already exists', 400);
      }

      // Check if employee ID exists
      const existingEmployee = await prisma.employee.findUnique({
        where: { employeeId }
      });

      if (existingEmployee) {
        throw new AppError('Employee ID already exists', 400);
      }

      // Generate temporary password
      const tempPassword = Math.random().toString(36).slice(-8);
      const hashedPassword = await bcrypt.hash(tempPassword, 12);

      // Create user and employee in transaction
      const result = await prisma.$transaction(async (tx) => {
        // Create user
        const user = await tx.user.create({
          data: {
            email,
            password: hashedPassword,
            firstName,
            lastName,
            phone,
            role: 'EMPLOYEE',
            emailVerified: false
          }
        });

        // Create employee
        const employee = await tx.employee.create({
          data: {
            userId: user.id,
            employeeId,
            departmentId,
            positionId,
            reportsToId,
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
            gender,
            maritalStatus,
            nationality,
            address,
            city,
            state,
            country,
            postalCode,
            employmentType,
            hireDate: new Date(hireDate),
            probationEndDate: probationEndDate ? new Date(probationEndDate) : null,
            salary,
            bankName,
            bankAccountNumber,
            bankIFSCCode,
            shiftId
          },
          include: {
            department: true,
            position: true,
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
        });

        return { user, employee };
      });

      // Send welcome email with credentials
      await emailService.sendEmail({
        to: email,
        subject: 'Welcome to HRMS - Your Account Details',
        template: 'employee-welcome',
        data: {
          name: `${firstName} ${lastName}`,
          email,
          password: tempPassword,
          loginUrl: `${process.env.FRONTEND_URL}/login`
        }
      });

      logger.info(`Employee created: ${employeeId}`);
      await auditLog('CREATE', 'Employee', result.employee.id, null, result.employee, req.ip, req.user.id);

      res.status(201).json({
        success: true,
        message: 'Employee created successfully',
        data: result.employee
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all employees with pagination and filters
  async getAllEmployees(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        page = 1,
        limit = 10,
        search,
        departmentId,
        positionId,
        employmentType,
        status,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      
      // Build where clause
      const where: any = {};

      if (search) {
        where.OR = [
          { employeeId: { contains: search, mode: 'insensitive' } },
          { user: { firstName: { contains: search, mode: 'insensitive' } } },
          { user: { lastName: { contains: search, mode: 'insensitive' } } },
          { user: { email: { contains: search, mode: 'insensitive' } } }
        ];
      }

      if (departmentId) where.departmentId = departmentId;
      if (positionId) where.positionId = positionId;
      if (employmentType) where.employmentType = employmentType;
      if (status) where.user = { isActive: status === 'active' };

      // Get employees
      const [employees, total] = await Promise.all([
        prisma.employee.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                avatar: true,
                role: true,
                isActive: true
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
            }
          },
          skip,
          take: Number(limit),
          orderBy: {
            [sortBy as string]: sortOrder
          }
        }),
        prisma.employee.count({ where })
      ]);

      res.json({
        success: true,
        data: employees,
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

  // Get single employee by ID
  async getEmployeeById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];

      const employee = await prisma.employee.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              avatar: true,
              role: true,
              isActive: true,
              lastLogin: true,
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
                  lastName: true,
                  email: true
                }
              }
            }
          },
          subordinates: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          },
          shift: true,
          payGrade: true,
          documents: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' }
          },
          leaveBalances: true,
          attendance: {
            take: 30,
            orderBy: { date: 'desc' }
          }
        }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      res.json({
        success: true,
        data: employee
      });
    } catch (error) {
      next(error);
    }
  }

  // Update employee
  async updateEmployee(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];
      const updateData = req.body;

      const employee = await prisma.employee.findUnique({
        where: { id },
        include: { user: true }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      // Remove fields that shouldn't be updated directly
      delete updateData.id;
      delete updateData.employeeId;
      delete updateData.userId;

      // Update user data if provided
      if (updateData.firstName || updateData.lastName || updateData.phone || updateData.email) {
        await prisma.user.update({
          where: { id: employee.userId },
          data: {
            firstName: updateData.firstName,
            lastName: updateData.lastName,
            phone: updateData.phone,
            email: updateData.email
          }
        });
      }

      // Update employee data
      const updatedEmployee = await prisma.employee.update({
        where: { id },
        data: {
          departmentId: updateData.departmentId,
          positionId: updateData.positionId,
          reportsToId: updateData.reportsToId,
          dateOfBirth: updateData.dateOfBirth ? new Date(updateData.dateOfBirth) : undefined,
          gender: updateData.gender,
          maritalStatus: updateData.maritalStatus,
          nationality: updateData.nationality,
          address: updateData.address,
          city: updateData.city,
          state: updateData.state,
          country: updateData.country,
          postalCode: updateData.postalCode,
          employmentType: updateData.employmentType,
          probationEndDate: updateData.probationEndDate ? new Date(updateData.probationEndDate) : undefined,
          salary: updateData.salary,
          bankName: updateData.bankName,
          bankAccountNumber: updateData.bankAccountNumber,
          bankIFSCCode: updateData.bankIFSCCode,
          shiftId: updateData.shiftId,
          updatedBy: req.user.id
        },
        include: {
          user: true,
          department: true,
          position: true
        }
      });

      logger.info(`Employee updated: ${employee.employeeId}`);
      await auditLog('UPDATE', 'Employee', id, employee, updatedEmployee, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Employee updated successfully',
        data: updatedEmployee
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete employee (soft delete)
  async deleteEmployee(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];

      const employee = await prisma.employee.findUnique({
        where: { id },
        include: { user: true }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      // Soft delete employee and user
      await prisma.$transaction([
        prisma.employee.update({
          where: { id },
          data: {
            deletedAt: new Date(),
            updatedBy: req.user.id
          }
        }),
        prisma.user.update({
          where: { id: employee.userId },
          data: {
            isActive: false,
            deletedAt: new Date()
          }
        })
      ]);

      logger.info(`Employee deleted: ${employee.employeeId}`);
      await auditLog('DELETE', 'Employee', id, employee, null, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Employee deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get employee hierarchy
  async getEmployeeHierarchy(req: Request, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];

      const employee = await prisma.employee.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true
            }
          },
          position: true,
          reportsTo: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              },
              position: true
            }
          }
        }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      // Get reporting tree (upwards)
      const reportingTree = [];
      let currentReportsToId = employee.reportsToId;
      
      while (currentReportsToId) {
        const manager = await prisma.employee.findUnique({
          where: { id: currentReportsToId },
          include: {
            user: { select: { firstName: true, lastName: true } },
            position: true
          }
        });
        
        if (manager) {
          reportingTree.unshift({
            id: manager.id,
            name: `${manager.user.firstName} ${manager.user.lastName}`,
            position: manager.position?.title
          });
          currentReportsToId = manager.reportsToId;
        } else {
          break;
        }
      }

      // Get subordinates tree (downwards)
      const getSubordinates = async (empId: string): Promise<any[]> => {
        const subordinates = await prisma.employee.findMany({
          where: { reportsToId: empId },
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true
              }
            },
            position: true
          }
        });

        const result = [];
        for (const sub of subordinates) {
          result.push({
            id: sub.id,
            name: `${sub.user.firstName} ${sub.user.lastName}`,
            position: sub.position?.title,
            subordinates: await getSubordinates(sub.id)
          });
        }
        return result;
      };

      const subordinateTree = await getSubordinates(id);

      res.json({
        success: true,
        data: {
          employee: {
            id: employee.id,
            name: `${employee.user.firstName} ${employee.user.lastName}`,
            position: employee.position?.title
          },
          reportingTo: reportingTree,
          subordinates: subordinateTree
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Update employee status (activate/deactivate)
  async updateEmployeeStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : req.params.id[0];
      const { isActive } = req.body;

      const employee = await prisma.employee.findUnique({
        where: { id },
        include: { user: true }
      });

      if (!employee) {
        throw new AppError('Employee not found', 404);
      }

      const updatedUser = await prisma.user.update({
        where: { id: employee.userId },
        data: {
          isActive,
          updatedBy: req.user.id
        }
      });

      const action = isActive ? 'ACTIVATED' : 'DEACTIVATED';
      logger.info(`Employee ${action}: ${employee.employeeId}`);
      await auditLog('UPDATE_STATUS', 'Employee', id, { isActive: !isActive }, { isActive }, req.ip, req.user.id);

      res.json({
        success: true,
        message: `Employee ${action.toLowerCase()} successfully`,
        data: { isActive: updatedUser.isActive }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get employee statistics
  async getEmployeeStats(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const [
        totalEmployees,
        activeEmployees,
        byDepartment,
        byEmploymentType,
        recentHires,
        upcomingProbations
      ] = await Promise.all([
        prisma.employee.count(),
        prisma.employee.count({
          where: { user: { isActive: true } }
        }),
        prisma.employee.groupBy({
          by: ['departmentId'],
          _count: true,
          where: { departmentId: { not: null } }
        }),
        prisma.employee.groupBy({
          by: ['employmentType'],
          _count: true
        }),
        prisma.employee.findMany({
          where: {
            hireDate: {
              gte: new Date(new Date().setMonth(new Date().getMonth() - 1))
            }
          },
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: { hireDate: 'desc' },
          take: 10
        }),
        prisma.employee.findMany({
          where: {
            probationEndDate: {
              gte: new Date(),
              lte: new Date(new Date().setDate(new Date().getDate() + 30))
            }
          },
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: { probationEndDate: 'asc' }
        })
      ]);

      // Get department names
      const departments = await prisma.department.findMany({
        where: {
          id: { in: byDepartment.map(d => d.departmentId!).filter(Boolean) }
        }
      });

      const departmentStats = byDepartment.map(d => ({
        department: departments.find(dept => dept.id === d.departmentId)?.name || 'Unknown',
        count: d._count
      }));

      res.json({
        success: true,
        data: {
          overview: {
            total: totalEmployees,
            active: activeEmployees,
            inactive: totalEmployees - activeEmployees
          },
          byDepartment: departmentStats,
          byEmploymentType,
          recentHires,
          upcomingProbations: upcomingProbations.map(p => ({
            id: p.id,
            name: `${p.user.firstName} ${p.user.lastName}`,
            probationEndDate: p.probationEndDate,
            daysRemaining: Math.ceil((p.probationEndDate!.getTime() - new Date().getTime()) / (1000 * 3600 * 24))
          }))
        }
      });
    } catch (error) {
      next(error);
    }
  }
}