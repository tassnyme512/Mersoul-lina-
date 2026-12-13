import type { CodeRetrait } from '../../generated/prisma/client.js';

/**
 * Code du QR code envoyé au destinataire, utilisable une seule fois (NOT-02, RG-6).
 *
 * Reflet de la table `CodeRetrait` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class CodeRetraitEntity implements CodeRetrait {
  id: string;
  courrierId: string;
  token: string;
  utilise: boolean;
  dateUtilisation: Date | null;
  creeLe: Date;

  constructor(donnees: CodeRetrait) {
    Object.assign(this, donnees);
  }
}
