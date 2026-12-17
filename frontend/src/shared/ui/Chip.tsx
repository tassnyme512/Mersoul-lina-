import type { ButtonHTMLAttributes } from 'react';
import styles from './ui.module.css';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  /** Number shown to the right of the label (e.g. "Notifiés 15"). */
  counter?: number;
}

/** Clickable chip: list filters, choice of carrier, of member… (DESIGN.md §4). */
export function Chip({ active = false, counter, children, className = '', ...props }: ChipProps) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${className}`.trim()}
      aria-pressed={active}
      {...props}
    >
      {children}
      {counter !== undefined && <span className={styles.chipCounter}>{counter}</span>}
    </button>
  );
}
