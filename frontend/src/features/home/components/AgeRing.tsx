import styles from './home.module.css';

/** Return delay: the ring is full when the mail reaches J+15 (DESIGN.md §2). */
const FULL_AFTER_DAYS = 15;

/** Color of the reminder level reached (DESIGN.md §2: 0–2 days, J+3, J+7, J+10, J+15). */
export function ageColor(days: number) {
  if (days >= 15) return 'var(--ml-age-15)';
  if (days >= 10) return 'var(--ml-age-10)';
  if (days >= 7) return 'var(--ml-age-7)';
  if (days >= 3) return 'var(--ml-age-3)';
  return 'var(--ml-age-0)';
}

/** Initials in a ring that fills up with the waiting time, and "J+n" below. */
export function AgeRing({
  firstName,
  lastName,
  days,
  size = 60,
}: {
  firstName: string;
  lastName: string;
  days: number;
  size?: number;
}) {
  const radius = size / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.max(0.04, Math.min(days / FULL_AFTER_DAYS, 1));
  // A company (mail for the whole company) has no last name: its first two letters.
  const initials = (
    lastName ? `${firstName.charAt(0)}${lastName.charAt(0)}` : firstName.slice(0, 2)
  ).toUpperCase();
  return (
    <span className={styles.ring} title={`En attente depuis ${days} jour${days > 1 ? 's' : ''}`}>
      <span className={styles.ringCircle} style={{ width: size, height: size }}>
        <svg width={size} height={size} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ml-line)"
            strokeWidth="5"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ageColor(days)}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${circumference * filled} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className={styles.ringInitials}>{initials}</span>
      </span>
      <b>J+{days}</b>
    </span>
  );
}
