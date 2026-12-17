import type { CourrierEntrant } from '../../generated/prisma/client.js';
import type {
  Confidentialite,
  Priorite,
  StatutCourrier,
  TypeCourrier,
} from '../../generated/prisma/enums.js';

/**
 * Envoi reçu à l'accueil : lettre, colis, recommandé, cadeau ou document confidentiel.
 *
 * Reflet de la table `CourrierEntrant` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class CourrierEntrantEntity implements CourrierEntrant {
  id: string;
  /** Format SITE-AAAAMMJJ-NNNN, unique et jamais réutilisé (REC-01, RG-1). */
  numeroInterne: string;
  siteId: string;
  /** Fixée par le serveur (REC-02). Seul un manager peut la corriger. */
  dateReception: Date;
  type: TypeCourrier;
  numeroTracking: string | null;
  expediteur: string | null;
  description: string | null;
  priorite: Priorite;
  confidentialite: Confidentialite;
  statut: StatutCourrier;
  /** « Garder N jours de plus » : pas de nouvelle proposition de retour avant cette date. */
  retourReporteAu: Date | null;
  /** Un courrier peut être adressé à la société seule : le membre est alors vide. */
  societeId: string;
  membreId: string | null;
  emplacementId: string;
  transporteurId: string | null;
  enregistreParId: string;
  retraitId: string | null;
  modifieLe: Date;

  constructor(donnees: CourrierEntrant) {
    Object.assign(this, donnees);
  }
}
