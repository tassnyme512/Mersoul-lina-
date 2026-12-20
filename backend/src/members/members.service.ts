import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { toPrisma, type Page } from '../common/pagination/pagination.js';
import { IN_STOCK_STATUSES } from '../incoming-mails/incoming-mails.service.js';
import { MemberEntity } from './entities/member.entity.js';
import type { CreateMemberDto, ListMembersDto, UpdateMemberDto } from './dto/member.dto.js';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** A member has no siteId: we filter on their company's site. */
  async list(
    user: AuthUser,
    filters: ListMembersDto,
  ): Promise<
    Page<
      MemberEntity & {
        pendingCount: number;
        company: { id: string; companyName: string; isHost: boolean };
      }
    >
  > {
    const { page, size, skip, take } = toPrisma(filters);
    const search = filters.search?.trim();
    const where: Prisma.MemberWhereInput = {
      company: {
        ...filterBySites(user),
        ...(filters.siteId ? { siteId: filters.siteId } : {}),
      },
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(search
        ? {
            OR: [
              { lastName: { contains: search, mode: 'insensitive' } },
              { firstName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      active: filters.active ?? true,
    };

    const [rows, total] = await Promise.all([
      this.prisma.member.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take,
        // Mail still waiting at the front desk for this member (companies screen).
        include: {
          _count: { select: { mails: { where: { status: { in: IN_STOCK_STATUSES } } } } },
          // Shown next to the name when the front desk searches a person on the whole site.
          company: { select: { id: true, companyName: true, isHost: true } },
        },
      }),
      this.prisma.member.count({ where }),
    ]);
    return {
      elements: rows.map(({ _count, company, ...row }) => ({
        ...new MemberEntity(row),
        pendingCount: _count.mails,
        company,
      })),
      total,
      page,
      size,
    };
  }

  async find(user: AuthUser, id: string) {
    const member = await this.prisma.member.findUniqueOrThrow({
      where: { id },
      include: { company: { select: { siteId: true } } },
    });
    checkSiteAccess(user, member.company.siteId);
    const { company: _company, ...data } = member;
    return new MemberEntity(data);
  }

  async create(user: AuthUser, data: CreateMemberDto) {
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: data.companyId },
    });
    checkSiteAccess(user, company.siteId);
    return new MemberEntity(await this.prisma.member.create({ data: data }));
  }

  async update(user: AuthUser, id: string, data: UpdateMemberDto) {
    this.audit.rememberBefore(await this.find(user, id));
    return new MemberEntity(await this.prisma.member.update({ where: { id }, data: data }));
  }

  /** "Deletion" = deactivation: the member's mail history is kept. */
  async deactivate(user: AuthUser, id: string) {
    this.audit.rememberBefore(await this.find(user, id));
    return new MemberEntity(
      await this.prisma.member.update({ where: { id }, data: { active: false } }),
    );
  }
}
