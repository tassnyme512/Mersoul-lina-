import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { toPrisma, type Page } from '../common/pagination/pagination.js';
import { IN_STOCK_STATUSES } from '../incoming-mails/incoming-mails.service.js';
import { CompanyEntity } from './entities/company.entity.js';
import type { CreateCompanyDto, ListCompaniesDto, UpdateCompanyDto } from './dto/company.dto.js';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    user: AuthUser,
    filters: ListCompaniesDto,
  ): Promise<Page<CompanyEntity & { memberCount: number; pendingCount: number }>> {
    const { page, size, skip, take } = toPrisma(filters);
    const where: Prisma.CompanyWhereInput = {
      ...filterBySites(user),
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.contractType ? { contractType: filters.contractType } : {}),
      ...(filters.search
        ? { companyName: { contains: filters.search.trim(), mode: 'insensitive' } }
        : {}),
      active: filters.active ?? true,
    };

    const [rows, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        // The site's own team first, then the clients in alphabetical order.
        orderBy: [{ isHost: 'desc' }, { companyName: 'asc' }],
        skip,
        take,
        // Active members and mail still waiting at the front desk (companies screen).
        include: {
          _count: {
            select: {
              members: { where: { active: true } },
              mails: { where: { status: { in: IN_STOCK_STATUSES } } },
            },
          },
        },
      }),
      this.prisma.company.count({ where }),
    ]);
    return {
      elements: rows.map(({ _count, ...row }) => ({
        ...new CompanyEntity(row),
        memberCount: _count.members,
        pendingCount: _count.mails,
      })),
      total,
      page,
      size,
    };
  }

  /** Loads a company, checking that the user has access to its site. */
  async find(user: AuthUser, id: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id } });
    checkSiteAccess(user, company.siteId);
    return new CompanyEntity(company);
  }

  /** Creates the company, and its first members if any, in a single transaction. */
  async create({ members, ...data }: CreateCompanyDto) {
    const company = await this.prisma.company.create({
      data: {
        ...data,
        ...(members?.length
          ? {
              members: {
                create: members.map((member) => ({
                  ...member,
                  email: member.email.trim().toLowerCase(),
                })),
              },
            }
          : {}),
      },
    });
    return new CompanyEntity(company);
  }

  async update(user: AuthUser, id: string, data: UpdateCompanyDto) {
    this.audit.rememberBefore(await this.find(user, id));
    return new CompanyEntity(await this.prisma.company.update({ where: { id }, data: data }));
  }

  /**
   * "Deletion" = deactivation: the company disappears from the lists and from reception,
   * but its mail history is kept.
   */
  async deactivate(user: AuthUser, id: string) {
    this.audit.rememberBefore(await this.find(user, id));
    return new CompanyEntity(
      await this.prisma.company.update({ where: { id }, data: { active: false } }),
    );
  }
}
