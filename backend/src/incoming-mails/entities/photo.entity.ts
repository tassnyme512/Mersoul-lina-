import type { Photo } from '../../generated/prisma/client.js';

/**
 * Photo of the item taken at reception (REC-06).
 *
 * Mirrors the `Photo` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class PhotoEntity implements Photo {
  id: string;
  mailId: string;
  /** File path in the S3 storage. */
  url: string;
  capturedAt: Date;

  constructor(data: Photo) {
    Object.assign(this, data);
  }
}
