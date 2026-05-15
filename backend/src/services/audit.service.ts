import type { AuditAction, Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

type AuditInput = {
  userId?: string;
  action: AuditAction;
  entity?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string;
  userAgent?: string;
};

export const auditService = {
  write(input: AuditInput) {
    return prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        metadata: input.metadata,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }
    });
  }
};
