import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';
import { JournalAuditEntity } from './entities/journal-audit.entity.js';
import type { ListerAuditDto } from './dto/lister-audit.dto.js';

/** Une entrée à inscrire dans le journal d'audit (ADM-02). */
export interface EntreeAudit {
  action: string;
  entite: string;
  entiteId?: string | null;
  utilisateurId?: string | null;
  siteId?: string | null;
  valeursAvant?: unknown;
  valeursApres?: unknown;
  adresseIP?: string | null;
}

/** Champs qui ne doivent jamais apparaître dans le journal. */
const CHAMPS_SENSIBLES = new Set(['motDePasse', 'accessToken', 'token']);

/** Informations propres à la requête en cours, partagées entre un service et l'intercepteur d'audit. */
export interface ContexteAudit {
  valeursAvant?: unknown;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  /** Mémoire isolée pour chaque requête (deux requêtes simultanées ne se mélangent pas). */
  readonly contexte = new AsyncLocalStorage<ContexteAudit>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * À appeler dans un service, avant une modification ou une suppression,
   * avec l'état de l'objet AVANT le changement. L'intercepteur l'inscrira dans
   * le journal à côté du nouvel état (ADM-02 : valeurs avant et après).
   *
   * @example
   * const avant = await this.prisma.societe.findUniqueOrThrow({ where: { id } });
   * this.audit.memoriserAvant(avant);
   * return this.prisma.societe.update({ where: { id }, data });
   */
  memoriserAvant(valeur: unknown): void {
    const contexte = this.contexte.getStore();
    if (contexte) {
      contexte.valeursAvant = valeur;
    }
  }

  /**
   * Inscrit une action dans le journal. Les champs sensibles (mots de passe, jetons) sont retirés.
   * Une erreur d'écriture est signalée dans les logs mais n'interrompt pas l'action de l'utilisateur.
   */
  async enregistrer(entree: EntreeAudit): Promise<void> {
    try {
      await this.prisma.journalAudit.create({
        data: {
          action: entree.action,
          entite: entree.entite,
          entiteId: entree.entiteId ?? null,
          utilisateurId: entree.utilisateurId ?? null,
          siteId: entree.siteId ?? null,
          adresseIP: entree.adresseIP ?? null,
          valeursAvant: versJson(entree.valeursAvant),
          valeursApres: versJson(entree.valeursApres),
        },
      });
    } catch (erreur) {
      this.logger.error(
        `Échec d'écriture dans le journal d'audit : ${entree.action} ${entree.entite}`,
        erreur,
      );
    }
  }

  /**
   * Consultation du journal (manager et super administrateur).
   * Un manager ne voit que les entrées de ses sites ; le super administrateur voit tout.
   */
  async lister(utilisateur: UtilisateurConnecte, filtres: ListerAuditDto) {
    const page = filtres.page ?? 1;
    const taille = filtres.taille ?? 20;

    const where: Prisma.JournalAuditWhereInput = {
      ...(filtres.siteId ? { siteId: filtres.siteId } : {}),
      ...(filtres.entite ? { entite: filtres.entite } : {}),
    };
    if (utilisateur.role !== Role.SUPER_ADMIN && !filtres.siteId) {
      where.siteId = { in: utilisateur.siteIds };
    }

    const [lignes, total] = await Promise.all([
      this.prisma.journalAudit.findMany({
        where,
        orderBy: { dateHeure: 'desc' },
        skip: (page - 1) * taille,
        take: taille,
      }),
      this.prisma.journalAudit.count({ where }),
    ]);

    return {
      elements: lignes.map((ligne) => new JournalAuditEntity(ligne)),
      total,
      page,
      taille,
    };
  }
}

/** Convertit une valeur en JSON pour la base, en retirant les champs sensibles. */
function versJson(valeur: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (valeur === undefined || valeur === null) {
    return Prisma.DbNull;
  }
  return JSON.parse(
    JSON.stringify(valeur, (cle, v) => (CHAMPS_SENSIBLES.has(cle) ? undefined : v)),
  ) as Prisma.InputJsonValue;
}
