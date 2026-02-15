// src/controllers/performance.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class PerformanceController {
  // Create performance review
  async createReview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const {
        employeeId,
        reviewPeriod,
        startDate,
        endDate,
        dueDate
      } = req.body;

      const reviewerId = req.user.employee?.id;

      if (!reviewerId) {
        throw new AppError('Reviewer employee record not found', 404);
      }

      const review = await prisma.performanceReview.create({
        data: {
          employeeId,
          reviewerId,
          reviewPeriod,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          dueDate: new Date(dueDate),
          status: 'PENDING',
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
          },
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
      });

      logger.info(`Performance review created for employee ${employeeId}`);
      await auditLog('REVIEW_CREATED', 'PerformanceReview', review.id, null, { employeeId, reviewPeriod }, req.ip);

      res.status(201).json({
        success: true,
        message: 'Performance review created successfully',
        data: review
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all reviews
  async getAllReviews(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        page = 1,
        limit = 10,
        employeeId,
        reviewerId,
        status
      } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = {};

      if (employeeId) where.employeeId = employeeId;
      if (reviewerId) where.reviewerId = reviewerId;
      if (status) where.status = status;

      const [reviews, total] = await Promise.all([
        prisma.performanceReview.findMany({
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
            },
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
          },
          orderBy: { createdAt: 'desc' }
        }),
        prisma.performanceReview.count({ where })
      ]);

      res.json({
        success: true,
        data: reviews,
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

  // Get my reviews (as employee)
  async getMyReviews(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const reviews = await prisma.performanceReview.findMany({
        where: { employeeId },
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
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        data: reviews
      });
    } catch (error) {
      next(error);
    }
  }

  // Get reviews to conduct (as reviewer)
  async getReviewsToConduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const reviewerId = req.user.employee?.id;

      if (!reviewerId) {
        throw new AppError('Employee record not found', 404);
      }

      const reviews = await prisma.performanceReview.findMany({
        where: {
          reviewerId,
          status: { not: 'COMPLETED' }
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
              },
              department: true,
              position: true
            }
          }
        },
        orderBy: { dueDate: 'asc' }
      });

      res.json({
        success: true,
        data: reviews
      });
    } catch (error) {
      next(error);
    }
  }

  // Get review by ID
  async getReviewById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const review = await prisma.performanceReview.findUnique({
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
      });

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      res.json({
        success: true,
        data: review
      });
    } catch (error) {
      next(error);
    }
  }

  // Submit self review
  async submitSelfReview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { selfReview, achievements } = req.body;

      const review = await prisma.performanceReview.findUnique({
        where: { id }
      });

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      if (review.employeeId !== req.user.employee?.id) {
        throw new AppError('Unauthorized', 403);
      }

      const updated = await prisma.performanceReview.update({
        where: { id },
        data: {
          selfReview,
          achievements,
          status: 'SELF_REVIEW',
          updatedBy: req.user.id
        }
      });

      logger.info(`Self review submitted for review ${id}`);
      await auditLog('SELF_REVIEW_SUBMITTED', 'PerformanceReview', id, review, { selfReview }, req.ip);

      res.json({
        success: true,
        message: 'Self review submitted successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Submit manager review
  async submitManagerReview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const {
        managerReview,
        overallRating,
        technicalSkills,
        communication,
        teamwork,
        leadership,
        productivity,
        areasOfImprovement,
        goals
      } = req.body;

      const review = await prisma.performanceReview.findUnique({
        where: { id }
      });

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      if (review.reviewerId !== req.user.employee?.id) {
        throw new AppError('Unauthorized', 403);
      }

      const updated = await prisma.performanceReview.update({
        where: { id },
        data: {
          managerReview,
          overallRating,
          technicalSkills,
          communication,
          teamwork,
          leadership,
          productivity,
          areasOfImprovement,
          goals,
          status: 'MANAGER_REVIEW',
          updatedBy: req.user.id
        }
      });

      logger.info(`Manager review submitted for review ${id}`);
      await auditLog('MANAGER_REVIEW_SUBMITTED', 'PerformanceReview', id, review, { overallRating }, req.ip);

      res.json({
        success: true,
        message: 'Manager review submitted successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Complete review (HR)
  async completeReview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { hrReview } = req.body;

      const review = await prisma.performanceReview.findUnique({
        where: { id }
      });

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      const updated = await prisma.performanceReview.update({
        where: { id },
        data: {
          hrReview,
          status: 'COMPLETED',
          completedAt: new Date(),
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

      logger.info(`Performance review completed: ${id} by HR ${req.user.id}`);
      await auditLog('REVIEW_COMPLETED', 'PerformanceReview', id, review, { status: 'COMPLETED' }, req.ip);

      res.json({
        success: true,
        message: 'Performance review completed successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete review
  async deleteReview(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const review = await prisma.performanceReview.findUnique({
        where: { id }
      });

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      await prisma.performanceReview.delete({
        where: { id }
      });

      logger.info(`Performance review deleted: ${id} by user ${req.user.id}`);
      await auditLog('REVIEW_DELETED', 'PerformanceReview', id, review, null, req.ip);

      res.json({
        success: true,
        message: 'Performance review deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}

export const performanceController = new PerformanceController();
