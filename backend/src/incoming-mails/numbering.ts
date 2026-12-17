/**
 * Internal number of a mail: SITE-YYYYMMDD-NNNN (REC-01).
 * Example: TUN-20261213-0001 = 1st mail received in Tunis on 13 December 2026.
 * The number is unique and never reused (RG-1): the database rejects duplicates.
 */

/** Time zone of the sites: the day changes at midnight Tunis time, not at midnight UTC. */
export const SITE_TIMEZONES = 'Africa/Tunis';

/** Today's date as YYYYMMDD, in the sites' time zone. */
export function compactDay(date: Date): string {
  // en-CA gives the YYYY-MM-DD format, which only needs compacting.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SITE_TIMEZONES,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replaceAll('-', '');
}

/** Prefix shared by every number of a site for one day: "TUN-20261213-". */
export function dayPrefix(siteCode: string, date: Date): string {
  return `${siteCode}-${compactDay(date)}-`;
}

/** Next number from the last number assigned that day (or null if it is the first one). */
export function nextNumber(prefix: string, lastNumber: string | null): string {
  const last = lastNumber ? Number.parseInt(lastNumber.slice(prefix.length), 10) : 0;
  return `${prefix}${String(last + 1).padStart(4, '0')}`;
}
