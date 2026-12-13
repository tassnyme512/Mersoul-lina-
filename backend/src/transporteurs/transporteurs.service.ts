import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { TransporteurEntity } from './entities/transporteur.entity.js';
import type {
  CreerTransporteurDto,
  ListerTransporteursDto,
  ModifierTransporteurDto,
} from './dto/transporteur.dto.js';

/** Les transporteurs sont communs à tous les sites : pas de cloisonnement. */
@Injectable()
export class TransporteursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async lister(filtres: ListerTransporteursDto) {
    const transporteurs = await this.prisma.transporteur.findMany({
      where: { actif: filtres.actif ?? true },
      orderBy: { nom: 'asc' },
    });
    return transporteurs.map((transporteur) => new TransporteurEntity(transporteur));
  }

  async trouver(id: string) {
    return new TransporteurEntity(
      await this.prisma.transporteur.findUniqueOrThrow({ where: { id } }),
    );
  }

  async creer(donnees: CreerTransporteurDto) {
    return new TransporteurEntity(await this.prisma.transporteur.create({ data: donnees }));
  }

  async modifier(id: string, donnees: ModifierTransporteurDto) {
    this.audit.memoriserAvant(await this.trouver(id));
    return new TransporteurEntity(
      await this.prisma.transporteur.update({ where: { id }, data: donnees }),
    );
  }

  async desactiver(id: string) {
    this.audit.memoriserAvant(await this.trouver(id));
    return new TransporteurEntity(
      await this.prisma.transporteur.update({ where: { id }, data: { actif: false } }),
    );
  }
}
