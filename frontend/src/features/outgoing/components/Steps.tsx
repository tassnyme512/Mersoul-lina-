import type { OutgoingStatus } from '@/shared/constants/enums';
import { OUTGOING_STATUS_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import styles from './outgoing.module.css';

const ORDER: OutgoingStatus[] = ['PREPARED', 'SENT', 'DELIVERED'];

/** 1 Préparé — 2 Envoyé — 3 Livré, the steps already reached in indigo. */
export function Steps({ status }: { status: OutgoingStatus }) {
  const reached = ORDER.indexOf(status);
  return (
    <ol className={styles.steps} aria-label="Étapes de l'envoi">
      {ORDER.map((step, index) => (
        <li
          key={step}
          className={index <= reached ? styles.reached : undefined}
          aria-current={index === reached ? 'step' : undefined}
        >
          <span>{index < reached ? <Icon name="check" size={13} /> : index + 1}</span>
          {OUTGOING_STATUS_LABELS[step]}
        </li>
      ))}
    </ol>
  );
}
