import type { PickupCode } from '../../generated/prisma/client.js';

/**
 * Code of the QR code sent to the recipient, usable only once (NOT-02, RG-6).
 *
 * Mirrors the `PickupCode` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class PickupCodeEntity implements PickupCode {
  id: string;
  mailId: string;
  token: string;
  used: boolean;
  usedAt: Date | null;
  createdAt: Date;

  constructor(data: PickupCode) {
    Object.assign(this, data);
  }
}
