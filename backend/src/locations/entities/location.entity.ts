import type { Location } from '../../generated/prisma/client.js';

/**
 * Physical storage place at the front desk (shelf, locked cabinet).
 *
 * Mirrors the `Location` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class LocationEntity implements Location {
  id: string;
  siteId: string;
  code: string;
  label: string;
  capacity: number;
  active: boolean;

  constructor(data: Location) {
    Object.assign(this, data);
  }
}
