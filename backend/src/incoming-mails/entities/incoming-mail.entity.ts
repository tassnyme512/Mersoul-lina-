import type { IncomingMail } from '../../generated/prisma/client.js';
import type {
  Confidentiality,
  Priority,
  MailStatus,
  MailType,
} from '../../generated/prisma/enums.js';

/**
 * Item received at the front desk: letter, parcel, registered mail, gift or confidential document.
 *
 * Mirrors the `IncomingMail` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class IncomingMailEntity implements IncomingMail {
  id: string;
  /** Format SITE-YYYYMMDD-NNNN, unique and never reused (REC-01, RG-1). */
  internalNumber: string;
  siteId: string;
  /** Set by the server (REC-02). Only a manager can correct it. */
  receivedAt: Date;
  type: MailType;
  trackingNumber: string | null;
  driverPhone: string | null;
  sender: string | null;
  description: string | null;
  priority: Priority;
  confidentiality: Confidentiality;
  status: MailStatus;
  /** "Keep N more days": no new return proposal before this date. */
  returnPostponedUntil: Date | null;
  /** A mail can be addressed to the company alone: the member is then empty. */
  companyId: string;
  memberId: string | null;
  locationId: string;
  carrierId: string | null;
  registeredById: string;
  pickupId: string | null;
  updatedAt: Date;

  constructor(data: IncomingMail) {
    Object.assign(this, data);
  }
}
