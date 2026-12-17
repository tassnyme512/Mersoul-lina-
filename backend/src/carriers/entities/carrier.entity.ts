import type { Carrier } from '../../generated/prisma/client.js';

/**
 * Delivery company. Optional for a hand-delivered letter.
 *
 * Mirrors the `Carrier` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class CarrierEntity implements Carrier {
  id: string;
  name: string;
  trackingUrl: string | null;
  active: boolean;

  constructor(data: Carrier) {
    Object.assign(this, data);
  }
}
