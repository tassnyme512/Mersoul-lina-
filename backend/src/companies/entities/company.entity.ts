import type { Company } from '../../generated/prisma/client.js';
import type { ContractType } from '../../generated/prisma/enums.js';

/**
 * Client company of a site.
 *
 * Mirrors the `Company` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class CompanyEntity implements Company {
  id: string;
  siteId: string;
  companyName: string;
  taxId: string;
  email: string;
  phone: string | null;
  officeNumber: string | null;
  contractType: ContractType;
  isHost: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Company) {
    Object.assign(this, data);
  }
}
