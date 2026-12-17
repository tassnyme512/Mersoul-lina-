import type { AuditLog, Prisma } from '../../generated/prisma/client.js';

/**
 * History of every action. Read-only: no row is ever updated or deleted.
 *
 * Mirrors the `AuditLog` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class AuditLogEntity implements AuditLog {
  id: string;
  userId: string | null;
  siteId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  valuesBefore: Prisma.JsonValue | null;
  valuesAfter: Prisma.JsonValue | null;
  ipAddress: string | null;
  dateTime: Date;

  constructor(data: AuditLog) {
    Object.assign(this, data);
  }
}
