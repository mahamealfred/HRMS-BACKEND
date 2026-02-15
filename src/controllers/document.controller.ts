// src/controllers/document.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';

export class DocumentController {
  // Upload document
  async uploadDocument(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const {
        employeeId,
        documentType,
        name,
        fileName,
        fileUrl,
        fileSize,
        mimeType,
        description,
        issueDate,
        expiryDate
      } = req.body;

      const document = await prisma.document.create({
        data: {
          employeeId: employeeId || req.user.employee?.id,
          documentType,
          name,
          fileName,
          fileUrl,
          fileSize,
          mimeType,
          description,
          issueDate: issueDate ? new Date(issueDate) : null,
          expiryDate: expiryDate ? new Date(expiryDate) : null,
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

      logger.info(`Document uploaded: ${name} by user ${req.user.id}`);
      await auditLog('DOCUMENT_UPLOADED', 'Document', document.id, null, { name, documentType }, req.ip);

      res.status(201).json({
        success: true,
        message: 'Document uploaded successfully',
        data: document
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all documents
  async getAllDocuments(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        page = 1,
        limit = 10,
        employeeId,
        documentType,
        isVerified
      } = req.query;

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = { deletedAt: null };

      if (employeeId) {
        where.employeeId = employeeId;
      }

      if (documentType) {
        where.documentType = documentType;
      }

      if (isVerified !== undefined) {
        where.isVerified = isVerified === 'true';
      }

      const [documents, total] = await Promise.all([
        prisma.document.findMany({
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
                }
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }),
        prisma.document.count({ where })
      ]);

      res.json({
        success: true,
        data: documents,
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

  // Get my documents
  async getMyDocuments(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employeeId = req.user.employee?.id;
      const { documentType } = req.query;

      if (!employeeId) {
        throw new AppError('Employee record not found', 404);
      }

      const where: any = {
        employeeId,
        deletedAt: null
      };

      if (documentType) {
        where.documentType = documentType;
      }

      const documents = await prisma.document.findMany({
        where,
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        data: documents
      });
    } catch (error) {
      next(error);
    }
  }

  // Get document by ID
  async getDocumentById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const document = await prisma.document.findUnique({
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
              }
            }
          }
        }
      });

      if (!document || document.deletedAt) {
        throw new AppError('Document not found', 404);
      }

      res.json({
        success: true,
        data: document
      });
    } catch (error) {
      next(error);
    }
  }

  // Update document
  async updateDocument(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { name, description, issueDate, expiryDate } = req.body;

      const existingDoc = await prisma.document.findUnique({
        where: { id }
      });

      if (!existingDoc || existingDoc.deletedAt) {
        throw new AppError('Document not found', 404);
      }

      const updateData: any = {
        updatedBy: req.user.id
      };

      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (issueDate !== undefined) updateData.issueDate = issueDate ? new Date(issueDate) : null;
      if (expiryDate !== undefined) updateData.expiryDate = expiryDate ? new Date(expiryDate) : null;

      const document = await prisma.document.update({
        where: { id },
        data: updateData
      });

      logger.info(`Document updated: ${id} by user ${req.user.id}`);
      await auditLog('DOCUMENT_UPDATED', 'Document', id, existingDoc, updateData, req.ip);

      res.json({
        success: true,
        message: 'Document updated successfully',
        data: document
      });
    } catch (error) {
      next(error);
    }
  }

  // Verify document (HR only)
  async verifyDocument(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { isVerified } = req.body;

      const document = await prisma.document.findUnique({
        where: { id }
      });

      if (!document || document.deletedAt) {
        throw new AppError('Document not found', 404);
      }

      const updatedDoc = await prisma.document.update({
        where: { id },
        data: {
          isVerified,
          verifiedBy: isVerified ? req.user.id : null,
          verifiedAt: isVerified ? new Date() : null,
          updatedBy: req.user.id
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
        }
      });

      logger.info(`Document ${isVerified ? 'verified' : 'unverified'}: ${id} by user ${req.user.id}`);
      await auditLog('DOCUMENT_VERIFIED', 'Document', id, document, { isVerified }, req.ip);

      res.json({
        success: true,
        message: `Document ${isVerified ? 'verified' : 'unverified'} successfully`,
        data: updatedDoc
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete document (soft delete)
  async deleteDocument(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const document = await prisma.document.findUnique({
        where: { id }
      });

      if (!document || document.deletedAt) {
        throw new AppError('Document not found', 404);
      }

      await prisma.document.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          updatedBy: req.user.id
        }
      });

      logger.info(`Document deleted: ${id} by user ${req.user.id}`);
      await auditLog('DOCUMENT_DELETED', 'Document', id, document, null, req.ip);

      res.json({
        success: true,
        message: 'Document deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}

export const documentController = new DocumentController();
