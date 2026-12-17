import type { Pickup } from '../../generated/prisma/client.js';
import type { IdDocumentType } from '../../generated/prisma/enums.js';

/**
 * Proof of handover: signature, ID document, date, IP and agent (RET-02 to RET-04).
 * One pickup can cover several mails handed over with a single signature (RET-07).
 * A recorded pickup can be neither modified nor deleted (RG-7).
 *
 * Mirrors the `Pickup` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class PickupEntity implements Pickup {
  id: string;
  dateTime: Date;
  ipAddress: string;
  /** Path of the signature image in the S3 storage. */
  signatureUrl: string;
  idDocumentType: IdDocumentType;
  /** Last four characters of the ID document number: the full number is never kept. */
  idDocumentLastChars: string;
  collectorName: string;
  isProxy: boolean;
  memberId: string | null;
  agentId: string;

  constructor(data: Pickup) {
    Object.assign(this, data);
  }
}
