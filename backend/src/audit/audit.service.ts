import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditLogEntity } from './entities/audit-log.entity.js';
import type { ListAuditDto } from './dto/list-audit.dto.js';

/** An entry to write to the audit log (ADM-02). */
export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  userId?: string | null;
  siteId?: string | null;
  valuesBefore?: unknown;
  valuesAfter?: unknown;
  ipAddress?: string | null;
}

/** Fields that must never appear in the log. */
const SENSITIVE_FIELDS = new Set(['password', 'accessToken', 'token']);

/** Information specific to the current request, shared between a service and the audit interceptor. */
export interface AuditContext {
  valuesBefore?: unknown;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  /** Isolated memory for each request (two simultaneous requests never mix). */
  readonly context = new AsyncLocalStorage<AuditContext>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Call this in a service, before an update or a deletion,
   * with the object's state BEFORE the change. The interceptor will write it to
   * the log next to the new state (ADM-02: values before and after).
   *
   * @example
   * const before = await this.prisma.company.findUniqueOrThrow({ where: { id } });
   * this.audit.rememberBefore(before);
   * return this.prisma.company.update({ where: { id }, data });
   */
  rememberBefore(value: unknown): void {
    const context = this.context.getStore();
    if (context) {
      context.valuesBefore = value;
    }
  }

  /**
   * Writes an action to the log. Sensitive fields (passwords, tokens) are removed.
   * A write error is reported in the logs but does not interrupt the user's action.
   */
  async save(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          userId: entry.userId ?? null,
          siteId: entry.siteId ?? null,
          ipAddress: entry.ipAddress ?? null,
          valuesBefore: toJson(entry.valuesBefore),
          valuesAfter: toJson(entry.valuesAfter),
        },
      });
    } catch (error) {
      this.logger.error(`Failed to write to the audit log: ${entry.action} ${entry.entity}`, error);
    }
  }

  /**
   * Log viewing (manager and super administrator).
   * A manager only sees the entries of their sites; the super administrator sees everything.
   */
  async list(user: AuthUser, filters: ListAuditDto) {
    const page = filters.page ?? 1;
    const size = filters.size ?? 20;

    const where: Prisma.AuditLogWhereInput = {
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.entity ? { entity: filters.entity } : {}),
    };
    if (user.role !== Role.SUPER_ADMIN && !filters.siteId) {
      where.siteId = { in: user.siteIds };
    }

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { dateTime: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      elements: rows.map((row) => new AuditLogEntity(row)),
      total,
      page,
      size,
    };
  }
}

/** Converts a value to JSON for the database, removing sensitive fields. */
function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === undefined || value === null) {
    return Prisma.DbNull;
  }
  return JSON.parse(
    JSON.stringify(value, (key, v) => (SENSITIVE_FIELDS.has(key) ? undefined : v)),
  ) as Prisma.InputJsonValue;
}
