/**
 * Calendar days in Tunis time (RG-3: delays counted in calendar days
 * from the received date). A mail received at 23:30 is at D+1 the next morning.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const TUNIS_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Tunis',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "2026-12-14": today's date in Tunis for this instant. */
export function tunisDate(instant: Date): string {
  return TUNIS_DATE.format(instant);
}

function toDay(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

/** Number of calendar days between reception and now (0 on the same day). */
export function calendarDays(since: Date, now: Date = new Date()): number {
  return toDay(tunisDate(now)) - toDay(tunisDate(since));
}

/** Date (in Tunis) on which a delay of N days is reached: "2026-12-17". */
export function dueDate(since: Date, days: number): string {
  return new Date((toDay(tunisDate(since)) + days) * DAY_MS).toISOString().slice(0, 10);
}
