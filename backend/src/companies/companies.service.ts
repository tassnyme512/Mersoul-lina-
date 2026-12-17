import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { toPrisma, type Page } from '../common/pagination/pagination.js';
import { CompanyEntity } from './entities/company.entity.js';
import type { CreateCompanyDto, ListCompaniesDto, UpdateCompanyDto } from './dto/company.dto.js';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser, filters: ListCompaniesDto): Promise<Page<CompanyEntity>> {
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
      this.prisma.company.findMany({ where, orderBy: { companyName: 'asc' }, skip, take }),
      this.prisma.company.count({ where }),
    ]);
    return { elements: rows.map((row) => new CompanyEntity(row)), total, page, size };
  }

  /** Loads a company, checking that the user has access to its site. */
  async find(user: AuthUser, id: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id } });
    checkSiteAccess(user, company.siteId);
    return new CompanyEntity(company);
  }

  async create(data: CreateCompanyDto) {
    return new CompanyEntity(await this.prisma.company.create({ data: data }));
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
