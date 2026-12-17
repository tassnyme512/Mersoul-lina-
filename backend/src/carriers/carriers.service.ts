import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CarrierEntity } from './entities/carrier.entity.js';
import type { CreateCarrierDto, ListCarriersDto, UpdateCarrierDto } from './dto/carrier.dto.js';

const DAY = 24 * 60 * 60 * 1000;

/** Carriers are shared by every site: no site isolation. */
@Injectable()
export class CarriersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Active carriers by default (reception). ?all=true also returns the deactivated ones,
   * with the number of mails received over the last 30 days (administration screen).
   */
  async list(filters: ListCarriersDto) {
    const since = new Date(Date.now() - 30 * DAY);
    const carriers = await this.prisma.carrier.findMany({
      where: filters.all ? {} : { active: filters.active ?? true },
      orderBy: { name: 'asc' },
      include: { _count: { select: { mails: { where: { receivedAt: { gte: since } } } } } },
    });
    return carriers.map(({ _count, ...carrier }) => ({
      ...new CarrierEntity(carrier),
      recentMailCount: _count.mails,
    }));
  }

  async find(id: string) {
    return new CarrierEntity(await this.prisma.carrier.findUniqueOrThrow({ where: { id } }));
  }

  async create(data: CreateCarrierDto) {
    return new CarrierEntity(await this.prisma.carrier.create({ data: data }));
  }

  async update(id: string, data: UpdateCarrierDto) {
    this.audit.rememberBefore(await this.find(id));
    return new CarrierEntity(await this.prisma.carrier.update({ where: { id }, data: data }));
  }

  async deactivate(id: string) {
    this.audit.rememberBefore(await this.find(id));
    return new CarrierEntity(
      await this.prisma.carrier.update({ where: { id }, data: { active: false } }),
    );
  }
}
