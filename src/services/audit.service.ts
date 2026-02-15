// src/services/audit.service.ts
import { prisma } from '../app';

export async function auditLog(
  action: string,
  entityType: string,
  entityId: string | null,
  oldValues: any,
  newValues: any,
  ipAddress?: string,
  userId?: string
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        oldValues: oldValues ? JSON.parse(JSON.stringify(oldValues)) : null,
        newValues: newValues ? JSON.parse(JSON.stringify(newValues)) : null,
        ipAddress,
        userAgent: null // Can be added from request
      }
    });
  } catch (error) {
    console.error('Audit log creation failed:', error);
  }
}