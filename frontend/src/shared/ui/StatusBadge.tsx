import type { MailStatus } from '../constants/enums';
import { MAIL_STATUS_LABELS } from '../constants/labels';
import styles from './ui.module.css';

/** CSS variables of each status (DESIGN.md §2: never invent a new color). */
const COLORS: Record<MailStatus, string> = {
  RECEIVED: 'received',
  NOTIFIED: 'notified',
  REMINDED: 'reminder',
  PICKED_UP: 'pickedUp',
  TO_RETURN: 'a-retourner',
  RETURNED: 'returned',
};

/** Status badge of a mail: colored dot + label (meaning never relies on color alone). */
export function StatusBadge({ status }: { status: MailStatus }) {
  const key = COLORS[status];
  return (
    <span
      className={styles.badge}
      style={{ background: `var(--ml-status-${key}-bg)`, color: `var(--ml-status-${key}-fg)` }}
    >
      {MAIL_STATUS_LABELS[status]}
    </span>
  );
}
