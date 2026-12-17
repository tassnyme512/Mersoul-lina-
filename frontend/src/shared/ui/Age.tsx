import styles from './ui.module.css';

/** Age thresholds and colors (DESIGN.md §2: 0–2 d, D+3, D+7, D+10, D+15). */
const LEVELS = [
  { since: 15, color: 'var(--ml-age-15)' },
  { since: 10, color: 'var(--ml-age-10)' },
  { since: 7, color: 'var(--ml-age-7)' },
  { since: 3, color: 'var(--ml-age-3)' },
  { since: 0, color: 'var(--ml-age-0)' },
];

/** Number of calendar days between reception and today (RG-3). */
export function daysSince(date: string | Date): number {
  const start = new Date(date);
  const today = new Date();
  start.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - start.getTime()) / 86_400_000));
}

/** "J+3" followed by a 4-segment gauge colored by reminder level. */
export function Age({ receivedAt }: { receivedAt: string }) {
  const days = daysSince(receivedAt);
  const { color } = LEVELS.find((level) => days >= level.since)!;
  const filledSegments = days >= 15 ? 4 : days >= 7 ? 3 : days >= 3 ? 2 : 1;
  return (
    <span className={styles.age} title={`Reçu il y a ${days} jour${days > 1 ? 's' : ''}`}>
      <span className={styles.ageText}>{`J+${days}`}</span>
      <span className={styles.ageGauge} aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <i key={index} style={{ background: index < filledSegments ? color : undefined }} />
        ))}
      </span>
    </span>
  );
}
