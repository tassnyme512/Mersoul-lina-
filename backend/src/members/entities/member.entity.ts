import type { Member } from '../../generated/prisma/client.js';

/**
 * Employee of a company, recipient of mail. Has no account in the MVP.
 *
 * Mirrors the `Member` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class MemberEntity implements Member {
  id: string;
  companyId: string;
  lastName: string;
  firstName: string;
  email: string;
  phone: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Member) {
    Object.assign(this, data);
  }
}
