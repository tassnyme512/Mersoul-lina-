import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import { versPrisma, type Page } from '../common/pagination/pagination.js';
import { SocieteEntity } from './entities/societe.entity.js';
import type { CreerSocieteDto, ListerSocietesDto, ModifierSocieteDto } from './dto/societe.dto.js';

@Injectable()
export class SocietesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async lister(
    utilisateur: UtilisateurConnecte,
    filtres: ListerSocietesDto,
  ): Promise<Page<SocieteEntity>> {
    const { page, taille, skip, take } = versPrisma(filtres);
    const where: Prisma.SocieteWhereInput = {
      ...filtreParSites(utilisateur),
      ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
      ...(filtres.typeContrat ? { typeContrat: filtres.typeContrat } : {}),
      ...(filtres.recherche
        ? { raisonSociale: { contains: filtres.recherche.trim(), mode: 'insensitive' } }
        : {}),
      actif: filtres.actif ?? true,
    };

    const [lignes, total] = await Promise.all([
      this.prisma.societe.findMany({ where, orderBy: { raisonSociale: 'asc' }, skip, take }),
      this.prisma.societe.count({ where }),
    ]);
    return { elements: lignes.map((ligne) => new SocieteEntity(ligne)), total, page, taille };
  }

  /** Charge une société en vérifiant que l'utilisateur a accès à son site. */
  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    const societe = await this.prisma.societe.findUniqueOrThrow({ where: { id } });
    verifierAccesSite(utilisateur, societe.siteId);
    return new SocieteEntity(societe);
  }

  async creer(donnees: CreerSocieteDto) {
    return new SocieteEntity(await this.prisma.societe.create({ data: donnees }));
  }

  async modifier(utilisateur: UtilisateurConnecte, id: string, donnees: ModifierSocieteDto) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new SocieteEntity(await this.prisma.societe.update({ where: { id }, data: donnees }));
  }

  /**
   * « Suppression » = désactivation : la société disparaît des listes et de la réception,
   * mais son historique de courriers est conservé.
   */
  async desactiver(utilisateur: UtilisateurConnecte, id: string) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new SocieteEntity(
      await this.prisma.societe.update({ where: { id }, data: { actif: false } }),
    );
  }
}
