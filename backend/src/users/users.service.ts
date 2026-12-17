import { BadRequestException, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { toPrisma, type Page } from '../common/pagination/pagination.js';
import { UserEntity } from './entities/user.entity.js';
import type {
  ChangePasswordDto,
  CreateUserDto,
  ListUsersDto,
  UpdateUserDto,
} from './dto/user.dto.js';

/** The user is always reloaded without their password, with their sites. */
const WITHOUT_PASSWORD = {
  id: true,
  lastName: true,
  firstName: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
  sites: { select: { id: true, code: true, name: true } },
} as const satisfies Prisma.UserSelect;

type UserWithSites = Prisma.UserGetPayload<{ select: typeof WITHOUT_PASSWORD }>;

/** API response: the user, never their password, and their sites. */
function toResponse({ sites, ...user }: UserWithSites) {
  return { ...new UserEntity(user), sites };
}

/** bcrypt cost: 10 is the recommended value (about 0.1 s per password). */
const BCRYPT_COST = 10;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(filters: ListUsersDto): Promise<Page<ReturnType<typeof toResponse>>> {
    const { page, size, skip, take } = toPrisma(filters);
    const search = filters.search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(filters.siteId ? { sites: { some: { id: filters.siteId } } } : {}),
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.active !== undefined ? { active: filters.active } : {}),
      ...(search
        ? {
            OR: [
              { lastName: { contains: search, mode: 'insensitive' } },
              { firstName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: WITHOUT_PASSWORD,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { elements: rows.map(toResponse), total, page, size };
  }

  async find(id: string) {
    return toResponse(
      await this.prisma.user.findUniqueOrThrow({ where: { id }, select: WITHOUT_PASSWORD }),
    );
  }

  /** Creates an account. The password is hashed before being saved. */
  async create({ siteIds, password, email, ...data }: CreateUserDto) {
    const user = await this.prisma.user.create({
      data: {
        ...data,
        email: email.trim().toLowerCase(),
        password: await bcrypt.hash(password, BCRYPT_COST),
        sites: { connect: siteIds.map((id) => ({ id })) },
      },
      select: WITHOUT_PASSWORD,
    });
    return toResponse(user);
  }

  async update(author: AuthUser, id: string, { siteIds, email, ...data }: UpdateUserDto) {
    if (id === author.id && (data.active === false || (data.role && data.role !== author.role))) {
      throw new BadRequestException(
        'Vous ne pouvez pas désactiver votre propre compte ni changer votre rôle.',
      );
    }
    this.audit.rememberBefore(await this.find(id));

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...data,
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        // "set" replaces the list of sites with the new one.
        ...(siteIds ? { sites: { set: siteIds.map((siteId) => ({ id: siteId })) } } : {}),
      },
      select: WITHOUT_PASSWORD,
    });
    return toResponse(user);
  }

  /** Resets a user's password. The log keeps no readable trace of it. */
  async changePassword(id: string, { password }: ChangePasswordDto) {
    const user = await this.prisma.user.update({
      where: { id },
      data: { password: await bcrypt.hash(password, BCRYPT_COST) },
      select: WITHOUT_PASSWORD,
    });
    return toResponse(user);
  }

  /** "Deletion" = deactivation: the account can no longer sign in, its history stays. */
  async deactivate(author: AuthUser, id: string) {
    if (id === author.id) {
      throw new BadRequestException('Vous ne pouvez pas désactiver votre propre compte.');
    }
    this.audit.rememberBefore(await this.find(id));
    return toResponse(
      await this.prisma.user.update({
        where: { id },
        data: { active: false },
        select: WITHOUT_PASSWORD,
      }),
    );
  }
}
