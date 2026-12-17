import type { Site } from '../../generated/prisma/client.js';

/**
 * Building of the network. Root of the model: almost all data belongs to a site.
 *
 * Mirrors the `Site` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class SiteEntity implements Site {
  id: string;
  /** Short code used in the internal number of the mails (e.g. TUN → TUN-20261213-0001). */
  code: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  /** Pickup hours shown in the notification email (NOT-01). */
  pickupHours: string | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Site) {
    Object.assign(this, data);
  }
}
