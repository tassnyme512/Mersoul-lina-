import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { SiteEntity } from './entities/site.entity.js';
import { ParametreSiteEntity } from './entities/parametre-site.entity.js';
import type { CreerSiteDto, ModifierSiteDto, ParametresSiteDto } from './dto/site.dto.js';

@Injectable()
export class SitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Les sites visibles par l'utilisateur : tous pour le super admin, les siens pour les autres. */
  async lister(utilisateur: UtilisateurConnecte) {
    const sites = await this.prisma.site.findMany({
      where: utilisateur.role === Role.SUPER_ADMIN ? {} : { id: { in: utilisateur.siteIds } },
      orderBy: { nom: 'asc' },
    });
    return sites.map((site) => new SiteEntity(site));
  }

  async trouver(siteId: string) {
    return new SiteEntity(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
  }

  /** Crée le site et ses délais de relance par défaut (3, 7, 10, 15 jours). */
  async creer(donnees: CreerSiteDto) {
    const site = await this.prisma.site.create({
      data: { ...donnees, parametres: { create: {} } },
    });
    return new SiteEntity(site);
  }

  async modifier(siteId: string, donnees: ModifierSiteDto) {
    this.audit.memoriserAvant(await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } }));
    return new SiteEntity(await this.prisma.site.update({ where: { id: siteId }, data: donnees }));
  }

  /**
   * Supprime un site. Seulement possible s'il est vide (aucune société, aucun courrier…) :
   * sinon la base refuse et l'API renvoie 409.
   */
  async supprimer(siteId: string) {
    const site = await this.prisma.site.findUniqueOrThrow({ where: { id: siteId } });
    this.audit.memoriserAvant(site);
    await this.prisma.site.delete({ where: { id: siteId } });
    return new SiteEntity(site);
  }

  async parametres(siteId: string) {
    return new ParametreSiteEntity(
      await this.prisma.parametreSite.findUniqueOrThrow({ where: { siteId } }),
    );
  }

  /** Modifie les délais de relance. Ils doivent être dans l'ordre : relance 1 < relance 2 < alerte < retour. */
  async modifierParametres(siteId: string, donnees: ParametresSiteDto) {
    const { delaiRelance1, delaiRelance2, delaiAlerteManager, delaiRetour } = donnees;
    if (!(
      delaiRelance1 < delaiRelance2 &&
      delaiRelance2 < delaiAlerteManager &&
      delaiAlerteManager < delaiRetour
    )) {
      throw new BadRequestException(
        'Les délais doivent être croissants : relance 1 < relance 2 < alerte manager < retour.',
      );
    }
    this.audit.memoriserAvant(await this.prisma.parametreSite.findUnique({ where: { siteId } }));
    const parametres = await this.prisma.parametreSite.upsert({
      where: { siteId },
      update: donnees,
      create: { ...donnees, siteId },
    });
    return new ParametreSiteEntity(parametres);
  }
}
