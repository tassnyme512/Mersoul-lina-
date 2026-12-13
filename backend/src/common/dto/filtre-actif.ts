import { Transform } from 'class-transformer';

/**
 * Convertit le paramètre d'adresse ?actif=true / ?actif=false en booléen.
 * Absent : reste undefined (le service applique alors sa valeur par défaut).
 */
export const VersBooleen = () =>
  Transform(({ value }) => (value === undefined ? undefined : value === 'true' || value === true));
