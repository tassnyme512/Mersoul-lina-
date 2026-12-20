import type { OutgoingMail } from '../../generated/prisma/client.js';
import type { OutgoingStatus } from '../../generated/prisma/enums.js';

/**
 * Item sent by a company from the front desk (SOR-01 to SOR-03).
 *
 * Mirrors the `OutgoingMail` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class OutgoingMailEntity implements OutgoingMail {
  id: string;
  internalNumber: string;
  siteId: string;
  companyId: string;
  recipient: string;
  address: string;
  trackingNumber: string | null;
  driverPhone: string | null;
  status: OutgoingStatus;
  sentAt: Date | null;
  deliveredAt: Date | null;
  scanUrl: string | null;
  depositProofUrl: string | null;
  carrierId: string | null;
  registeredById: string;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: OutgoingMail) {
    Object.assign(this, data);
  }
}
