import type { JournalAudit, Prisma } from '../../generated/prisma/client.js';

/**
 * Historique de toutes les actions. Lecture seule : aucune ligne n'est modifiée ni supprimée.
 *
 * Reflet de la table `JournalAudit` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class JournalAuditEntity implements JournalAudit {
  id: string;
  utilisateurId: string | null;
  siteId: string | null;
  action: string;
  entite: string;
  entiteId: string | null;
  valeursAvant: Prisma.JsonValue | null;
  valeursApres: Prisma.JsonValue | null;
  adresseIP: string | null;
  dateHeure: Date;

  constructor(donnees: JournalAudit) {
    Object.assign(this, donnees);
  }
}
