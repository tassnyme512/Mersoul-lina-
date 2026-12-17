import styles from './ui.module.css';

interface LogoProps {
  /** light: white badge (on a dark background) · indigo: indigo badge (navigation bar). */
  variant?: 'light' | 'indigo';
  size?: number;
  /** Size of the name next to the logo (0 to hide it). */
  nameSize?: number;
}

/**
 * Mersoul'lina logo (DESIGN.md §7): an envelope whose flap draws an M,
 * and a lavender dot, "a mail for us". The dot and the flap move slowly.
 */
export function Logo({ variant = 'indigo', size = 36, nameSize = 20 }: LogoProps) {
  const light = variant === 'light';
  const stroke = light ? '#14142B' : '#FFFFFF';
  return (
    <span className={styles.logo}>
      <span
        className={styles.logoBadge}
        style={{
          width: size,
          height: size,
          background: light ? '#FFFFFF' : 'var(--ml-indigo)',
        }}
      >
        <svg
          width={size * 0.72}
          height={size * 0.72}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <rect x="4" y="10" width="24" height="17" rx="3.5" stroke={stroke} strokeWidth="2.4" />
          <path
            className={styles.logoFlap}
            d="M4.8 11.5 L11 19.5 L16 13.5 L21 19.5 L27.2 11.5"
            stroke="#A9ABFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            className={styles.logoDot}
            cx="25.5"
            cy="7"
            r="3.6"
            fill="#A9ABFF"
            stroke={light ? '#FFFFFF' : '#14142B'}
            strokeWidth="1.6"
          />
        </svg>
      </span>
      {nameSize > 0 && (
        <span className={styles.logoName} style={{ fontSize: nameSize }}>
          Mersoul&apos;lina
        </span>
      )}
    </span>
  );
}
