import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { sanitizeCsvCell } from '../../modules/contacts/csv-utils';

export interface AuditRecordInput {
  organizationId?: string | null;
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  metadata?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditQuery {
  page?: number;
  limit?: number;
  resource?: string;
  action?: string;
  userId?: string;
  search?: string;
  from?: string;
  to?: string;
}

/**
 * Central writer/reader for the audit trail. Writing never throws: an audit failure must
 * not break the business action that triggered it.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditRecordInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          organizationId: input.organizationId ?? null,
          userId: input.userId ?? null,
          action: input.action.slice(0, 100),
          resource: input.resource.slice(0, 100),
          resourceId: input.resourceId ? String(input.resourceId).slice(0, 100) : null,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
          ipAddress: input.ipAddress ? String(input.ipAddress).slice(0, 45) : null,
          userAgent: input.userAgent ?? null,
        },
      });
    } catch (err: any) {
      this.logger.warn(`Audit write failed (${input.action}): ${err.message}`);
    }
  }

  private buildWhere(organizationId: string, q: AuditQuery): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = { organizationId };
    if (q.resource) where.resource = q.resource;
    if (q.action) where.action = { contains: q.action, mode: 'insensitive' };
    if (q.userId) where.userId = q.userId;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) (where.createdAt as any).gte = new Date(q.from);
      if (q.to) (where.createdAt as any).lte = new Date(q.to);
    }
    if (q.search) {
      where.OR = [
        { action: { contains: q.search, mode: 'insensitive' } },
        { resource: { contains: q.search, mode: 'insensitive' } },
        { resourceId: { contains: q.search, mode: 'insensitive' } },
        { user: { email: { contains: q.search, mode: 'insensitive' } } },
      ];
    }
    return where;
  }

  private shape(log: any) {
    return {
      id: log.id,
      createdAt: log.createdAt,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      // Aliases kept so older UI code (entityType / entityId) keeps working.
      entityType: log.resource,
      entityId: log.resourceId,
      metadata: log.metadata,
      ipAddress: log.ipAddress,
      user: log.user
        ? { id: log.user.id, firstName: log.user.firstName, lastName: log.user.lastName, email: log.user.email }
        : null,
    };
  }

  /** Paginated, filterable activity log for one tenant. */
  async list(organizationId: string, q: AuditQuery) {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const where = this.buildWhere(organizationId, q);

    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      }),
    ]);

    return {
      data: rows.map((r) => this.shape(r)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  /** Latest entries as a flat array (used by Settings → Audit Trail). */
  async latest(organizationId: string, limit = 100) {
    const rows = await this.prisma.auditLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(500, limit),
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
    return rows.map((r) => this.shape(r));
  }

  async exportCsv(organizationId: string, q: AuditQuery): Promise<string> {
    const where = this.buildWhere(organizationId, q);
    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000,
      include: { user: { select: { email: true } } },
    });
    const headers = ['Timestamp', 'Actor', 'Action', 'Resource', 'Resource ID', 'IP'];
    const lines = rows.map((r) =>
      [r.createdAt.toISOString(), r.user?.email || 'SYSTEM', r.action, r.resource, r.resourceId || '', r.ipAddress || '']
        .map((c) => `"${sanitizeCsvCell(String(c)).replace(/"/g, '""')}"`)
        .join(','),
    );
    return [headers.join(','), ...lines].join('\n');
  }
}
