import type { CourrierSortant } from '../../generated/prisma/client.js';
import type { StatutSortant } from '../../generated/prisma/enums.js';

/**
 * Envoi expédié par une société depuis l'accueil (SOR-01 à SOR-03).
 *
 * Reflet de la table `CourrierSortant` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class CourrierSortantEntity implements CourrierSortant {
  id: string;
  numeroInterne: string;
  siteId: string;
  societeId: string;
  destinataire: string;
  adresse: string;
  numeroTracking: string | null;
  statut: StatutSortant;
  dateEnvoi: Date | null;
  scanUrl: string | null;
  preuveDepotUrl: string | null;
  transporteurId: string | null;
  enregistreParId: string;
  creeLe: Date;
  modifieLe: Date;

  constructor(donnees: CourrierSortant) {
    Object.assign(this, donnees);
  }
}
