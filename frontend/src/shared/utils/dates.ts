const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** Midnight of a date, to compare calendar days. */
function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

/**
 * Short date and time, as in the mockups:
 * "Aujourd'hui, 08:52", "Hier, 17:41", "4 déc., 14:05", or "12 nov. 2025" for another year.
 */
export function formatWhen(value: string | Date): string {
  const date = new Date(value);
  const today = new Date();
  const days = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `Aujourd'hui, ${HOUR.format(date)}`;
  if (days === 1) return `Hier, ${HOUR.format(date)}`;
  if (date.getFullYear() !== today.getFullYear()) return DAY_MONTH_YEAR.format(date);
  return `${DAY_MONTH.format(date)}, ${HOUR.format(date)}`;
}
