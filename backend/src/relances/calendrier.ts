/**
 * Jours calendaires à l'heure de Tunis (RG-3 : délais comptés en jours calendaires
 * à partir de la date de réception). Un courrier reçu à 23:30 est à J+1 le lendemain matin.
 */

const JOUR_MS = 24 * 60 * 60 * 1000;

const DATE_TUNIS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Tunis',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** « 2026-12-14 » : la date du jour à Tunis pour cet instant. */
export function dateTunis(instant: Date): string {
  return DATE_TUNIS.format(instant);
}

function versJour(date: string): number {
  const [annee, mois, jour] = date.split('-').map(Number);
  return Date.UTC(annee, mois - 1, jour) / JOUR_MS;
}

/** Nombre de jours calendaires entre la réception et maintenant (0 le jour même). */
export function joursCalendaires(depuis: Date, maintenant: Date = new Date()): number {
  return versJour(dateTunis(maintenant)) - versJour(dateTunis(depuis));
}

/** Date (à Tunis) à laquelle un délai de N jours sera atteint : « 2026-12-17 ». */
export function dateEcheance(depuis: Date, jours: number): string {
  return new Date((versJour(dateTunis(depuis)) + jours) * JOUR_MS).toISOString().slice(0, 10);
}
