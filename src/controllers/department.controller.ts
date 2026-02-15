// src/controllers/department.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class DepartmentController {
  // Create new department
  async createDepartment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const {
        name,
        code,
        description,
        managerId,
        parentId,
        budget,
        location,
        phone,
        email
      } = req.body;

      // Check if code already exists
      const existingDept = await prisma.department.findUnique({
        where: { code }
      });

      if (existingDept) {
        throw new AppError('Department code already exists', 400);
      }

      const department = await prisma.department.create({
        data: {
          name,
          code,
          description,
          managerId,
          parentId,
          budget,
          location,
          phone,
          email,
          createdBy: req.user.id
        },
        include: {
          manager: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          },
          parent: true,
          _count: {
            select: { employees: true }
          }
        }
      });

      logger.info(`Department created: ${department.name} by user ${req.user.id}`);
      await auditLog('DEPARTMENT_CREATED', 'Department', department.id, null, { name }, req.ip);

      res.status(201).json({
        success: true,
        message: 'Department created successfully',
        data: department
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all departments
  async getAllDepartments(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        page = 1,
        limit = 10,
        search,
        managerId,
        isActive,
        includeInactive = 'false'
      } = req.query;

      const skip = (Number(page) - 1) * Number(limit);

      const where: any = {};

      if (search) {
        where.OR = [
          { name: { contains: search as string, mode: 'insensitive' } },
          { code: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } }
        ];
      }

      if (managerId) {
        where.managerId = managerId;
      }

      if (isActive) {
        where.isActive = isActive === 'true';
      }

      if (includeInactive !== 'true') {
        where.deletedAt = null;
      }

      const [departments, total] = await Promise.all([
        prisma.department.findMany({
          where,
          skip,
          take: Number(limit),
          include: {
            manager: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true
                  }
                }
              }
            },
            parent: true,
            children: true,
            _count: {
              select: { employees: true, positions: true }
            }
          },
          orderBy: { name: 'asc' }
        }),
        prisma.department.count({ where })
      ]);

      res.json({
        success: true,
        data: departments,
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

  // Get department by ID
  async getDepartmentById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const department = await prisma.department.findUnique({
        where: { id },
        include: {
          manager: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  phone: true
                }
              },
              position: true
            }
          },
          parent: true,
          children: {
            include: {
              _count: {
                select: { employees: true }
              }
            }
          },
          employees: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true
                }
              },
              position: true
            },
            where: { deletedAt: null },
            take: 10
          },
          positions: {
            where: { deletedAt: null }
          },
          _count: {
            select: { employees: true, positions: true }
          }
        }
      });

      if (!department) {
        throw new AppError('Department not found', 404);
      }

      res.json({
        success: true,
        data: department
      });
    } catch (error) {
      next(error);
    }
  }

  // Update department
  async updateDepartment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const {
        name,
        code,
        description,
        managerId,
        parentId,
        budget,
        location,
        phone,
        email,
        isActive
      } = req.body;

      const existingDept = await prisma.department.findUnique({
        where: { id }
      });

      if (!existingDept) {
        throw new AppError('Department not found', 404);
      }

      // Check if code is being changed and if new code already exists
      if (code && code !== existingDept.code) {
        const deptWithCode = await prisma.department.findUnique({
          where: { code }
        });

        if (deptWithCode) {
          throw new AppError('Department code already exists', 400);
        }
      }

      const updateData: any = {
        updatedBy: req.user.id
      };

      if (name !== undefined) updateData.name = name;
      if (code !== undefined) updateData.code = code;
      if (description !== undefined) updateData.description = description;
      if (managerId !== undefined) updateData.managerId = managerId;
      if (parentId !== undefined) updateData.parentId = parentId;
      if (budget !== undefined) updateData.budget = budget;
      if (location !== undefined) updateData.location = location;
      if (phone !== undefined) updateData.phone = phone;
      if (email !== undefined) updateData.email = email;
      if (isActive !== undefined) updateData.isActive = isActive;

      const department = await prisma.department.update({
        where: { id },
        data: updateData,
        include: {
          manager: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          },
          parent: true,
          _count: {
            select: { employees: true, positions: true }
          }
        }
      });

      logger.info(`Department updated: ${id} by user ${req.user.id}`);
      await auditLog('DEPARTMENT_UPDATED', 'Department', id, existingDept, updateData, req.ip);

      res.json({
        success: true,
        message: 'Department updated successfully',
        data: department
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete department (soft delete)
  async deleteDepartment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const department = await prisma.department.findUnique({
        where: { id },
        include: {
          employees: {
            where: { deletedAt: null },
            take: 1
          }
        }
      });

      if (!department) {
        throw new AppError('Department not found', 404);
      }

      if (department.employees.length > 0) {
        throw new AppError('Cannot delete department with active employees', 400);
      }

      await prisma.department.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          updatedBy: req.user.id
        }
      });

      logger.info(`Department deleted: ${id} by user ${req.user.id}`);
      await auditLog('DEPARTMENT_DELETED', 'Department', id, department, null, req.ip);

      res.json({
        success: true,
        message: 'Department deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get department hierarchy
  async getDepartmentHierarchy(_req: Request, res: Response, next: NextFunction) {
    try {
      const departments = await prisma.department.findMany({
        where: {
          deletedAt: null,
          parentId: null
        },
        include: {
          manager: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true
                }
              }
            }
          },
          children: {
            include: {
              manager: {
                include: {
                  user: {
                    select: {
                      id: true,
                      firstName: true,
                      lastName: true
                    }
                  }
                }
              },
              children: {
                include: {
                  manager: {
                    include: {
                      user: {
                        select: {
                          id: true,
                          firstName: true,
                          lastName: true
                        }
                      }
                    }
                  },
                  _count: {
                    select: { employees: true }
                  }
                }
              },
              _count: {
                select: { employees: true }
              }
            }
          },
          _count: {
            select: { employees: true }
          }
        }
      });

      res.json({
        success: true,
        data: departments
      });
    } catch (error) {
      next(error);
    }
  }

  // Get department statistics
  async getDepartmentStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const [
        totalDepartments,
        activeDepartments,
        totalEmployees,
        departmentSizes
      ] = await Promise.all([
        prisma.department.count({ where: { deletedAt: null } }),
        prisma.department.count({ where: { deletedAt: null, isActive: true } }),
        prisma.employee.count({ where: { deletedAt: null } }),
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

      const stats = {
        totalDepartments,
        activeDepartments,
        inactiveDepartments: totalDepartments - activeDepartments,
        totalEmployees,
        avgEmployeesPerDepartment: totalDepartments > 0 ? (totalEmployees / totalDepartments).toFixed(2) : 0,
        largestDepartments: departmentSizes.map(dept => ({
          id: dept.id,
          name: dept.name,
          employeeCount: dept._count.employees
        }))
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

export const departmentController = new DepartmentController();
