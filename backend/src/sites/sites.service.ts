import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { hostCompany } from '../companies/host-company.js';
import { SiteEntity } from './entities/site.entity.js';
import { SiteSettingsEntity } from './entities/site-settings.entity.js';
import type { CreateSiteDto, UpdateSiteDto, SiteSettingsDto } from './dto/site.dto.js';

@Injectable()
export class SitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Sites visible to the user: all of them for the super admin, their own for the others.
   * With a few counters for the "Sites and delays" screen.
   */
  async list(user: AuthUser) {
    const sites = await this.prisma.site.findMany({
      where: user.role === Role.SUPER_ADMIN ? {} : { id: { in: user.siteIds } },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            companies: { where: { active: true } },
            locations: { where: { active: true } },
            users: { where: { active: true } },
          },
        },
      },
    });
    return sites.map(({ _count, ...site }) => ({
      ...new SiteEntity(site),
      companyCount: _count.companies,
      locationCount: _count.locations,
      userCount: _count.users,
    }));
  }

  async find(siteId: string) {
    return new SiteEntity(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
  }

  /**
   * Creates the site and its default reminder delays (3, 7, 10, 15 days).
   * Super administrators are attached to it right away, so it appears in their site switch.
   * Its own "Startup Village" company is created too, for mail addressed to the site team.
   */
  async create(data: CreateSiteDto) {
    const superAdmins = await this.prisma.user.findMany({
      where: { role: Role.SUPER_ADMIN },
      select: { id: true },
    });
    const site = await this.prisma.site.create({
      data: {
        ...data,
        settings: { create: {} },
        users: { connect: superAdmins },
        companies: { create: hostCompany(data.code) },
      },
    });
    return new SiteEntity(site);
  }

  async update(siteId: string, data: UpdateSiteDto) {
    this.audit.rememberBefore(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
    return new SiteEntity(await this.prisma.site.update({ where: { id: siteId }, data: data }));
  }

  /**
   * Deletes a site. Only possible if it is empty (no client company, no mail…):
   * otherwise the database refuses and the API returns 409.
   * Its own "Startup Village" company goes with it, unless it has members or mail.
   */
  async remove(siteId: string) {
    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } });
    this.audit.rememberBefore(site);
    await this.prisma.$transaction([
      this.prisma.company.deleteMany({ where: { siteId, isHost: true } }),
      this.prisma.site.delete({ where: { id: siteId } }),
    ]);
    return new SiteEntity(site);
  }

  async settings(siteId: string) {
    return new SiteSettingsEntity(
      await this.prisma.siteSettings.findUniqueOrThrow({ where: { siteId } }),
    );
  }

  /** Updates the reminder delays. They must be in order: reminder 1 < reminder 2 < alert < return. */
  async updateSettings(siteId: string, data: SiteSettingsDto) {
    const { reminder1Delay, reminder2Delay, managerAlertDelay, returnDelay } = data;
    if (!(
      reminder1Delay < reminder2Delay &&
      reminder2Delay < managerAlertDelay &&
      managerAlertDelay < returnDelay
    )) {
      throw new BadRequestException(
        'Les délais doivent être croissants : relance 1 < relance 2 < alerte manager < retour.',
      );
    }
    this.audit.rememberBefore(await this.prisma.siteSettings.findUnique({ where: { siteId } }));
    const settings = await this.prisma.siteSettings.upsert({
      where: { siteId },
      update: data,
      create: { ...data, siteId },
    });
    return new SiteSettingsEntity(settings);
  }
}
