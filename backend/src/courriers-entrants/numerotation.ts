/**
 * Numéro interne d'un courrier : SITE-AAAAMMJJ-NNNN (REC-01).
 * Exemple : TUN-20261213-0001 = 1er courrier reçu à Tunis le 13 décembre 2026.
 * Le numéro est unique et n'est jamais réutilisé (RG-1) : la base refuse les doublons.
 */

/** Fuseau horaire des sites : la journée change à minuit heure de Tunis, pas à minuit UTC. */
export const FUSEAU_SITES = 'Africa/Tunis';

/** Date du jour au format AAAAMMJJ, dans le fuseau des sites. */
export function jourCompact(date: Date): string {
  // en-CA donne le format AAAA-MM-JJ, qu'il suffit de compacter.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSEAU_SITES,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replaceAll('-', '');
}

/** Début commun à tous les numéros d'un site pour une journée : « TUN-20261213- ». */
export function prefixeDuJour(codeSite: string, date: Date): string {
  return `${codeSite}-${jourCompact(date)}-`;
}

/** Numéro suivant à partir du dernier numéro attribué ce jour-là (ou null si c'est le premier). */
export function numeroSuivant(prefixe: string, dernierNumero: string | null): string {
  const dernier = dernierNumero ? Number.parseInt(dernierNumero.slice(prefixe.length), 10) : 0;
  return `${prefixe}${String(dernier + 1).padStart(4, '0')}`;
}
