import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { SiteEntity } from './entities/site.entity.js';
import { SiteSettingsEntity } from './entities/site-settings.entity.js';
import type { CreateSiteDto, UpdateSiteDto, SiteSettingsDto } from './dto/site.dto.js';

@Injectable()
export class SitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Sites visible to the user: all of them for the super admin, their own for the others. */
  async list(user: AuthUser) {
    const sites = await this.prisma.site.findMany({
      where: user.role === Role.SUPER_ADMIN ? {} : { id: { in: user.siteIds } },
      orderBy: { name: 'asc' },
    });
    return sites.map((site) => new SiteEntity(site));
  }

  async find(siteId: string) {
    return new SiteEntity(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
  }

  /** Creates the site and its default reminder delays (3, 7, 10, 15 days). */
  async create(data: CreateSiteDto) {
    const site = await this.prisma.site.create({
      data: { ...data, settings: { create: {} } },
    });
    return new SiteEntity(site);
  }

  async update(siteId: string, data: UpdateSiteDto) {
    this.audit.rememberBefore(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
    return new SiteEntity(await this.prisma.site.update({ where: { id: siteId }, data: data }));
  }

  /**
   * Deletes a site. Only possible if it is empty (no company, no mail…):
   * otherwise the database refuses and the API returns 409.
   */
  async remove(siteId: string) {
    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } });
    this.audit.rememberBefore(site);
    await this.prisma.site.delete({ where: { id: siteId } });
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
