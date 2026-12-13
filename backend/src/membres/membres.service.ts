import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { filtreParSites, verifierAccesSite } from '../common/acces-site/acces-site.js';
import { versPrisma, type Page } from '../common/pagination/pagination.js';
import { MembreEntity } from './entities/membre.entity.js';
import type { CreerMembreDto, ListerMembresDto, ModifierMembreDto } from './dto/membre.dto.js';

@Injectable()
export class MembresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Un membre n'a pas de siteId : on filtre par le site de sa société. */
  async lister(
    utilisateur: UtilisateurConnecte,
    filtres: ListerMembresDto,
  ): Promise<Page<MembreEntity>> {
    const { page, taille, skip, take } = versPrisma(filtres);
    const recherche = filtres.recherche?.trim();
    const where: Prisma.MembreWhereInput = {
      societe: {
        ...filtreParSites(utilisateur),
        ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
      },
      ...(filtres.societeId ? { societeId: filtres.societeId } : {}),
      ...(recherche
        ? {
            OR: [
              { nom: { contains: recherche, mode: 'insensitive' } },
              { prenom: { contains: recherche, mode: 'insensitive' } },
              { email: { contains: recherche, mode: 'insensitive' } },
            ],
          }
        : {}),
      actif: filtres.actif ?? true,
    };

    const [lignes, total] = await Promise.all([
      this.prisma.membre.findMany({
        where,
        orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
        skip,
        take,
      }),
      this.prisma.membre.count({ where }),
    ]);
    return { elements: lignes.map((ligne) => new MembreEntity(ligne)), total, page, taille };
  }

  async trouver(utilisateur: UtilisateurConnecte, id: string) {
    const membre = await this.prisma.membre.findUniqueOrThrow({
      where: { id },
      include: { societe: { select: { siteId: true } } },
    });
    verifierAccesSite(utilisateur, membre.societe.siteId);
    const { societe: _societe, ...donnees } = membre;
    return new MembreEntity(donnees);
  }

  async creer(utilisateur: UtilisateurConnecte, donnees: CreerMembreDto) {
    const societe = await this.prisma.societe.findUniqueOrThrow({
      where: { id: donnees.societeId },
    });
    verifierAccesSite(utilisateur, societe.siteId);
    return new MembreEntity(await this.prisma.membre.create({ data: donnees }));
  }

  async modifier(utilisateur: UtilisateurConnecte, id: string, donnees: ModifierMembreDto) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new MembreEntity(await this.prisma.membre.update({ where: { id }, data: donnees }));
  }

  /** « Suppression » = désactivation : l'historique des courriers du membre est conservé. */
  async desactiver(utilisateur: UtilisateurConnecte, id: string) {
    this.audit.memoriserAvant(await this.trouver(utilisateur, id));
    return new MembreEntity(
      await this.prisma.membre.update({ where: { id }, data: { actif: false } }),
    );
  }
}
