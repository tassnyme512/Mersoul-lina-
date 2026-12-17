import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthService } from '../auth/auth.service.js';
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
    private readonly auth: AuthService,
  ) {}

  async list(
    filters: ListUsersDto,
  ): Promise<Page<ReturnType<typeof toResponse> & { lastLoginAt: Date | null }>> {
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

    // Last login of each user of the page (read from the audit log, one query).
    const logins = await this.prisma.auditLog.groupBy({
      by: ['userId'],
      where: { action: 'LOGIN', userId: { in: rows.map((row) => row.id) } },
      _max: { dateTime: true },
    });
    const lastLogin = new Map(logins.map((login) => [login.userId, login._max.dateTime]));

    return {
      elements: rows.map((row) => ({
        ...toResponse(row),
        lastLoginAt: lastLogin.get(row.id) ?? null,
      })),
      total,
      page,
      size,
    };
  }

  async find(id: string) {
    return toResponse(
      await this.prisma.user.findUniqueOrThrow({ where: { id }, select: WITHOUT_PASSWORD }),
    );
  }

  /**
   * Creates an account. The password is hashed before being saved.
   * Without a password, the account gets a random one (unknown to anyone) and an invitation email
   * lets the person choose their own (ADM-01).
   */
  async create({ siteIds, password, email, ...data }: CreateUserDto) {
    const user = await this.prisma.user.create({
      data: {
        ...data,
        email: email.trim().toLowerCase(),
        password: await bcrypt.hash(password ?? randomBytes(32).toString('base64url'), BCRYPT_COST),
        sites: { connect: siteIds.map((id) => ({ id })) },
      },
      select: WITHOUT_PASSWORD,
    });
    const invitationSent = password ? false : await this.trySendInvitation(user.id);
    return { ...toResponse(user), invitationSent };
  }

  /** Sends the invitation email again (link expired, email lost…). */
  async resendInvitation(id: string) {
    const user = await this.find(id);
    if (!user.active) {
      throw new BadRequestException('Ce compte est désactivé.');
    }
    if (!(await this.trySendInvitation(id))) {
      throw new BadRequestException(
        "L'email d'invitation n'a pas pu être envoyé. Réessayez plus tard.",
      );
    }
    return { ...user, invitationSent: true };
  }

  private async trySendInvitation(id: string): Promise<boolean> {
    try {
      await this.auth.sendInvitation(id);
      return true;
    } catch {
      return false;
    }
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
