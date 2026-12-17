import type { SendStatus } from '../constants/enums';
import styles from './ui.module.css';

/** Colors taken from the mail statuses (DESIGN.md: no new color). */
const APPEARANCE: Record<SendStatus, { label: string; key: string }> = {
  PENDING: { label: 'En attente', key: 'received' },
  SENT: { label: 'Envoyé', key: 'pickedUp' },
  FAILED: { label: 'Échec', key: 'a-retourner' },
};

/** Send status of a notification: colored dot + label. */
export function SendBadge({ status }: { status: SendStatus }) {
  const { label, key } = APPEARANCE[status];
  return (
    <span
      className={styles.badge}
      style={{ background: `var(--ml-status-${key}-bg)`, color: `var(--ml-status-${key}-fg)` }}
    >
      {label}
    </span>
  );
}
