import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { filterBySites, checkSiteAccess } from '../common/site-access/site-access.js';
import { LocationEntity } from './entities/location.entity.js';
import type { CreateLocationDto, ListLocationsDto, UpdateLocationDto } from './dto/location.dto.js';

/** Statuses of a mail still physically at the front desk (it takes up a slot). */
const IN_STOCK_STATUSES = ['RECEIVED', 'NOTIFIED', 'REMINDED', 'TO_RETURN'] as const;

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * List of locations, with how full they are (the mockup's "fill tiles"):
   * occupancy = number of mails still in stock at this location.
   */
  async list(user: AuthUser, filters: ListLocationsDto) {
    const locations = await this.prisma.location.findMany({
      where: {
        ...filterBySites(user),
        ...(filters.siteId ? { siteId: filters.siteId } : {}),
        active: filters.active ?? true,
      },
      orderBy: [{ siteId: 'asc' }, { code: 'asc' }],
      include: {
        _count: { select: { mails: { where: { status: { in: [...IN_STOCK_STATUSES] } } } } },
      },
    });
    return locations.map(({ _count, ...location }) => ({
      ...new LocationEntity(location),
      occupancy: _count.mails,
    }));
  }

  async find(user: AuthUser, id: string) {
    const location = await this.prisma.location.findUniqueOrThrow({ where: { id } });
    checkSiteAccess(user, location.siteId);
    return new LocationEntity(location);
  }

  async create(data: CreateLocationDto) {
    return new LocationEntity(await this.prisma.location.create({ data: data }));
  }

  async update(user: AuthUser, id: string, data: UpdateLocationDto) {
    this.audit.rememberBefore(await this.find(user, id));
    return new LocationEntity(await this.prisma.location.update({ where: { id }, data: data }));
  }

  async deactivate(user: AuthUser, id: string) {
    this.audit.rememberBefore(await this.find(user, id));
    return new LocationEntity(
      await this.prisma.location.update({ where: { id }, data: { active: false } }),
    );
  }
}
