import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import { EmplacementEntity } from './entities/emplacement.entity.js';
import type {
  CreerEmplacementDto,
  ListerEmplacementsDto,
  ModifierEmplacementDto,
} from './dto/emplacement.dto.js';

/** Statuts d'un courrier encore physiquement à l'accueil (il occupe une place). */
const STATUTS_EN_STOCK = ['RECU', 'NOTIFIE', 'RELANCE', 'A_RETOURNER'] as const;

@Injectable()
export class EmplacementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Liste des emplacements, avec leur taux de remplissage (« tuiles de remplissage » de la maquette) :
   * occupation = nombre de courriers encore en stock à cet emplacement.
   */
  async lister(utilisateur: UtilisateurConnecte, filtres: ListerEmplacementsDto) {
    const emplacements = await this.prisma.emplacement.findMany({
      where: {
        ...filtreParSites(utilisateur),
        ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
        actif: filtres.actif ?? true,
      },
      orderBy: [{ siteId: 'asc' }, { code: 'asc' }],
      include: {
        _count: { select: { courriers: { where: { statut: { in: [...STATUTS_EN_STOCK] } } } } },
      },
    });
    return emplacements.map(({ _count, ...emplacement }) => ({
      ...new EmplacementEntity(emplacement),
      occupation: _count.courriers,
    }));
  }

  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    const emplacement = await this.prisma.emplacement.findUniqueOrThrow({ where: { id } });
    verifierAccesSite(utilisateur, emplacement.siteId);
    return new EmplacementEntity(emplacement);
  }

  async creer(donnees: CreerEmplacementDto) {
    return new EmplacementEntity(await this.prisma.emplacement.create({ data: donnees }));
  }

  async modifier(utilisateur: UtilisateurConnecte, id: string, donnees: ModifierEmplacementDto) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new EmplacementEntity(
      await this.prisma.emplacement.update({ where: { id }, data: donnees }),
    );
  }

  async desactiver(utilisateur: UtilisateurConnecte, id: string) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new EmplacementEntity(
      await this.prisma.emplacement.update({ where: { id }, data: { actif: false } }),
    );
  }
}
