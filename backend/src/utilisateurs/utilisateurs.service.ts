import { BadRequestException, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { versPrisma, type Page } from '../common/pagination/pagination.js';
import { UtilisateurEntity } from './entities/utilisateur.entity.js';
import type {
  ChangerMotDePasseDto,
  CreerUtilisateurDto,
  ListerUtilisateursDto,
  ModifierUtilisateurDto,
} from './dto/utilisateur.dto.js';

/** On relit toujours l'utilisateur sans son mot de passe, avec ses sites. */
const SANS_MOT_DE_PASSE = {
  id: true,
  nom: true,
  prenom: true,
  email: true,
  role: true,
  actif: true,
  creeLe: true,
  modifieLe: true,
  sites: { select: { id: true, code: true, nom: true } },
} as const satisfies Prisma.UtilisateurSelect;

type UtilisateurAvecSites = Prisma.UtilisateurGetPayload<{ select: typeof SANS_MOT_DE_PASSE }>;

/** Réponse de l'API : l'utilisateur, jamais son mot de passe, et ses sites. */
function versReponse({ sites, ...utilisateur }: UtilisateurAvecSites) {
  return { ...new UtilisateurEntity(utilisateur), sites };
}

/** Coût du chiffrement bcrypt : 10 est la valeur recommandée (environ 0,1 s par mot de passe). */
const COUT_BCRYPT = 10;

@Injectable()
export class UtilisateursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async lister(filtres: ListerUtilisateursDto): Promise<Page<ReturnType<typeof versReponse>>> {
    const { page, taille, skip, take } = versPrisma(filtres);
    const recherche = filtres.recherche?.trim();
    const where: Prisma.UtilisateurWhereInput = {
      ...(filtres.siteId ? { sites: { some: { id: filtres.siteId } } } : {}),
      ...(filtres.role ? { role: filtres.role } : {}),
      ...(filtres.actif !== undefined ? { actif: filtres.actif } : {}),
      ...(recherche
        ? {
            OR: [
              { nom: { contains: recherche, mode: 'insensitive' } },
              { prenom: { contains: recherche, mode: 'insensitive' } },
              { email: { contains: recherche, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [lignes, total] = await Promise.all([
      this.prisma.utilisateur.findMany({
        where,
        select: SANS_MOT_DE_PASSE,
        orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
        skip,
        take,
      }),
      this.prisma.utilisateur.count({ where }),
    ]);
    return { elements: lignes.map(versReponse), total, page, taille };
  }

  async trouver(id: string) {
    return versReponse(
      await this.prisma.utilisateur.findUniqueOrThrow({ where: { id }, select: SANS_MOT_DE_PASSE }),
    );
  }

  /** Crée un compte. Le mot de passe est chiffré avant d'être enregistré. */
  async creer({ siteIds, motDePasse, email, ...donnees }: CreerUtilisateurDto) {
    const utilisateur = await this.prisma.utilisateur.create({
      data: {
        ...donnees,
        email: email.trim().toLowerCase(),
        motDePasse: await bcrypt.hash(motDePasse, COUT_BCRYPT),
        sites: { connect: siteIds.map((id) => ({ id })) },
      },
      select: SANS_MOT_DE_PASSE,
    });
    return versReponse(utilisateur);
  }

  async modifier(
    auteur: UtilisateurConnecte,
    id: string,
    { siteIds, email, ...donnees }: ModifierUtilisateurDto,
  ) {
    if (
      id === auteur.id &&
      (donnees.actif === false || (donnees.role && donnees.role !== auteur.role))
    ) {
      throw new BadRequestException(
        'Vous ne pouvez pas désactiver votre propre compte ni changer votre rôle.',
      );
    }
    this.audit.memoriserAvant(await this.trouver(id));

    const utilisateur = await this.prisma.utilisateur.update({
      where: { id },
      data: {
        ...donnees,
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        // « set » remplace la liste des sites par la nouvelle.
        ...(siteIds ? { sites: { set: siteIds.map((siteId) => ({ id: siteId })) } } : {}),
      },
      select: SANS_MOT_DE_PASSE,
    });
    return versReponse(utilisateur);
  }

  /** Réinitialise le mot de passe d'un utilisateur. Le journal n'en garde aucune trace lisible. */
  async changerMotDePasse(id: string, { motDePasse }: ChangerMotDePasseDto) {
    const utilisateur = await this.prisma.utilisateur.update({
      where: { id },
      data: { motDePasse: await bcrypt.hash(motDePasse, COUT_BCRYPT) },
      select: SANS_MOT_DE_PASSE,
    });
    return versReponse(utilisateur);
  }

  /** « Suppression » = désactivation : le compte ne peut plus se connecter, son historique reste. */
  async desactiver(auteur: UtilisateurConnecte, id: string) {
    if (id === auteur.id) {
      throw new BadRequestException('Vous ne pouvez pas désactiver votre propre compte.');
    }
    this.audit.memoriserAvant(await this.trouver(id));
    return versReponse(
      await this.prisma.utilisateur.update({
        where: { id },
        data: { actif: false },
        select: SANS_MOT_DE_PASSE,
      }),
    );
  }
}
