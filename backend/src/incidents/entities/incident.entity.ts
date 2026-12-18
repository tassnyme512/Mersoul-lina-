import type { Incident } from '../../generated/prisma/client.js';
import type { IncidentStatus, IncidentType } from '../../generated/prisma/enums.js';

/**
 * Problem found on a mail (ADM-03).
 *
 * Mirrors the `Incident` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class IncidentEntity implements Incident {
  id: string;
  number: number;
  mailId: string;
  type: IncidentType;
  description: string;
  photoKey: string | null;
  status: IncidentStatus;
  declaredAt: Date;
  declaredById: string;
  resolvedAt: Date | null;
  resolvedById: string | null;
  resolution: string | null;

  constructor(data: Incident) {
    Object.assign(this, data);
  }
}
