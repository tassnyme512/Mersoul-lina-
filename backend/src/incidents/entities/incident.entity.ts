import type { Incident } from '../../generated/prisma/client.js';
import type { TypeIncident } from '../../generated/prisma/enums.js';

/**
 * Anomalie constatée sur un courrier (ADM-03).
 *
 * Reflet de la table `Incident` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class IncidentEntity implements Incident {
  id: string;
  courrierId: string;
  type: TypeIncident;
  description: string;
  dateDeclaration: Date;
  declareParId: string;

  constructor(donnees: Incident) {
    Object.assign(this, donnees);
  }
}
