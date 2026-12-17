import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CarrierEntity } from './entities/carrier.entity.js';
import type { CreateCarrierDto, ListCarriersDto, UpdateCarrierDto } from './dto/carrier.dto.js';

/** Carriers are shared by every site: no site isolation. */
@Injectable()
export class CarriersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(filters: ListCarriersDto) {
    const carriers = await this.prisma.carrier.findMany({
      where: { active: filters.active ?? true },
      orderBy: { name: 'asc' },
    });
    return carriers.map((carrier) => new CarrierEntity(carrier));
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
