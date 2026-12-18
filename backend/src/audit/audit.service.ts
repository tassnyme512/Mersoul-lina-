import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditLogEntity } from './entities/audit-log.entity.js';
import type { AuditCategory, ListAuditDto } from './dto/list-audit.dto.js';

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
   * Each entry comes with its author and a readable label of the object (mail number, company name…).
   */
  async list(user: AuthUser, filters: ListAuditDto) {
    const page = filters.page ?? 1;
    const size = filters.size ?? 20;

    const where: Prisma.AuditLogWhereInput = {
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.entity ? { entity: filters.entity } : {}),
      ...(filters.category ? CATEGORY_FILTERS[filters.category] : {}),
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
        include: { user: { select: { id: true, firstName: true, lastName: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    const labels = await this.objectLabels(rows);
    return {
      elements: rows.map(({ user: author, ...row }) => ({
        ...new AuditLogEntity(row),
        user: author,
        label: row.entityId ? (labels.get(`${row.entity}:${row.entityId}`) ?? null) : null,
      })),
      total,
      page,
      size,
    };
  }

  /** Logins of one user (profile screen): date and IP address. */
  async logins(userId: string, take = 10) {
    const rows = await this.prisma.auditLog.findMany({
      where: { userId, action: 'LOGIN' },
      orderBy: { dateTime: 'desc' },
      take,
      select: { id: true, dateTime: true, ipAddress: true },
    });
    return rows;
  }

  /**
   * Readable name of each object of the page, loaded in one query per entity type
   * (never one query per row).
   */
  private async objectLabels(rows: { entity: string; entityId: string | null }[]) {
    const ids = (entity: string) => [
      ...new Set(rows.filter((r) => r.entity === entity && r.entityId).map((r) => r.entityId!)),
    ];
    const labels = new Map<string, string>();
    const add = (entity: string, list: { id: string; label: string }[]) =>
      list.forEach((item) => labels.set(`${entity}:${item.id}`, item.label));

    const [
      mails,
      companies,
      members,
      users,
      sites,
      settings,
      locations,
      carriers,
      pickups,
      incidents,
      outgoing,
    ] = await Promise.all([
      this.prisma.incomingMail.findMany({
        where: { id: { in: ids('IncomingMail') } },
        select: { id: true, internalNumber: true },
      }),
      this.prisma.company.findMany({
        where: { id: { in: ids('Company') } },
        select: { id: true, companyName: true },
      }),
      this.prisma.member.findMany({
        where: { id: { in: ids('Member') } },
        select: { id: true, firstName: true, lastName: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: ids('User') } },
        select: { id: true, firstName: true, lastName: true },
      }),
      this.prisma.site.findMany({
        where: { id: { in: ids('Site') } },
        select: { id: true, name: true },
      }),
      this.prisma.siteSettings.findMany({
        where: { id: { in: ids('SiteSettings') } },
        select: { id: true, site: { select: { name: true } } },
      }),
      this.prisma.location.findMany({
        where: { id: { in: ids('Location') } },
        select: { id: true, code: true },
      }),
      this.prisma.carrier.findMany({
        where: { id: { in: ids('Carrier') } },
        select: { id: true, name: true },
      }),
      this.prisma.pickup.findMany({
        where: { id: { in: ids('Pickup') } },
        select: { id: true, mails: { select: { internalNumber: true } } },
      }),
      this.prisma.incident.findMany({
        where: { id: { in: ids('Incident') } },
        select: { id: true, number: true },
      }),
      this.prisma.outgoingMail.findMany({
        where: { id: { in: ids('OutgoingMail') } },
        select: { id: true, internalNumber: true },
      }),
    ]);

    add(
      'IncomingMail',
      mails.map((m) => ({ id: m.id, label: m.internalNumber })),
    );
    add(
      'Company',
      companies.map((c) => ({ id: c.id, label: c.companyName })),
    );
    add(
      'Member',
      members.map((m) => ({ id: m.id, label: `${m.firstName} ${m.lastName}` })),
    );
    add(
      'User',
      users.map((u) => ({ id: u.id, label: `${u.firstName} ${u.lastName}` })),
    );
    add(
      'Site',
      sites.map((x) => ({ id: x.id, label: x.name })),
    );
    add(
      'SiteSettings',
      settings.map((x) => ({ id: x.id, label: x.site.name })),
    );
    add(
      'Location',
      locations.map((l) => ({ id: l.id, label: l.code })),
    );
    add(
      'Carrier',
      carriers.map((c) => ({ id: c.id, label: c.name })),
    );
    add(
      'Pickup',
      pickups.map((p) => ({
        id: p.id,
        label: p.mails.map((m) => m.internalNumber).join(', '),
      })),
    );
    add(
      'Incident',
      incidents.map((i) => ({ id: i.id, label: `INC-${String(i.number).padStart(4, '0')}` })),
    );
    add(
      'OutgoingMail',
      outgoing.map((o) => ({ id: o.id, label: o.internalNumber })),
    );
    return labels;
  }
}

/** Audit screen chips → database filter. */
const SETTINGS_ENTITIES = [
  'Site',
  'SiteSettings',
  'Location',
  'Carrier',
  'User',
  'Company',
  'Member',
];
const CATEGORY_FILTERS: Record<AuditCategory, Prisma.AuditLogWhereInput> = {
  MAIL: {
    OR: [
      { entity: { in: ['OutgoingMail', 'Incident'] } },
      { entity: 'IncomingMail', NOT: { action: 'UPDATE' } },
    ],
  },
  PICKUP: { entity: 'Pickup' },
  CORRECTION: { entity: 'IncomingMail', action: 'UPDATE' },
  SETTINGS: {
    entity: { in: SETTINGS_ENTITIES },
    action: {
      notIn: ['LOGIN', 'LOGIN_FAILED', 'RESET_REQUESTED', 'PASSWORD_RESET', 'PASSWORD_CHANGED'],
    },
  },
  LOGIN: {
    action: {
      in: ['LOGIN', 'LOGIN_FAILED', 'RESET_REQUESTED', 'PASSWORD_RESET', 'PASSWORD_CHANGED'],
    },
  },
};

/** Converts a value to JSON for the database, removing sensitive fields. */
function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === undefined || value === null) {
    return Prisma.DbNull;
  }
  return JSON.parse(
    JSON.stringify(value, (key, v) => (SENSITIVE_FIELDS.has(key) ? undefined : v)),
  ) as Prisma.InputJsonValue;
}
