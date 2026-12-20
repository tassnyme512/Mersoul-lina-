import type { ReactNode } from 'react';
import styles from './ui.module.css';

/** Tones of the small labels: neutral, blue, solid blue, mint, sand, red. */
export type TagTone = 'neutral' | 'blue' | 'solid' | 'mint' | 'sand' | 'red' | 'outline';

/** Small rounded label: contract type, role, site… */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={`${styles.tag} ${styles[`tag-${tone}`]}`}>{children}</span>;
}
