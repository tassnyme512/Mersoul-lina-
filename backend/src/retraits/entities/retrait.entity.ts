import type { Retrait } from '../../generated/prisma/client.js';
import type { TypePiece } from '../../generated/prisma/enums.js';

/**
 * Preuve de remise : signature, pièce d'identité, date, IP et agent (RET-02 à RET-04).
 * Un retrait peut couvrir plusieurs courriers remis avec une seule signature (RET-07).
 * Un retrait enregistré n'est ni modifiable ni supprimable (RG-7).
 *
 * Reflet de la table `Retrait` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class RetraitEntity implements Retrait {
  id: string;
  dateHeure: Date;
  adresseIP: string;
  /** Chemin de l'image de la signature dans le stockage S3. */
  signatureUrl: string;
  typePiece: TypePiece;
  /** Quatre derniers caractères du numéro de la pièce : on ne garde jamais le numéro complet. */
  pieceDerniersCaracteres: string;
  nomRetirant: string;
  estMandataire: boolean;
  membreId: string | null;
  agentId: string;

  constructor(donnees: Retrait) {
    Object.assign(this, donnees);
  }
}
