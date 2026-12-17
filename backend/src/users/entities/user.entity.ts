import type { User } from '../../generated/prisma/client.js';
import type { Role } from '../../generated/prisma/enums.js';

/**
 * Coworking staff member with an account (super admin, manager, receptionist).
 *
 * Mirrors the `User` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 * The password is deliberately not exposed: this class is used for API responses.
 */
export class UserEntity implements Omit<User, 'password'> {
  id: string;
  lastName: string;
  firstName: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Omit<User, 'password'>) {
    Object.assign(this, data);
  }
}
